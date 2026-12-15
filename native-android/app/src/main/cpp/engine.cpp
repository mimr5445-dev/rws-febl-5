#include <jni.h>
#include <GLES3/gl3.h>
#include <android/log.h>
#define CGLTF_IMPLEMENTATION
#include <cgltf.h>

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <mutex>
#include <string>
#include <vector>

#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, "RakanEngine", __VA_ARGS__)

namespace {
struct DrawMesh {
    GLuint vertices = 0;
    GLuint indices = 0;
    GLsizei indexCount = 0;
    float color[4] = {0.78f, 0.72f, 0.62f, 1.0f};
};

std::vector<DrawMesh> meshes;
GLuint program = 0;
GLint angleLocation = -1, tiltLocation = -1, aspectLocation = -1, colorLocation = -1;
int viewportWidth = 1, viewportHeight = 1;
float orbit = 0.0f, tilt = 0.08f;
std::mutex statusMutex;
std::string statusText = "محرك راكان الأصلي — GLES 3";

void setStatus(const std::string& value) {
    std::lock_guard<std::mutex> guard(statusMutex);
    statusText = value;
}

GLuint compile(GLenum kind, const char* source) {
    GLuint shader = glCreateShader(kind);
    glShaderSource(shader, 1, &source, nullptr);
    glCompileShader(shader);
    GLint ok = GL_FALSE;
    glGetShaderiv(shader, GL_COMPILE_STATUS, &ok);
    if (!ok) {
        char log[1024]{};
        glGetShaderInfoLog(shader, sizeof(log), nullptr, log);
        LOGE("Shader compile failed: %s", log);
        glDeleteShader(shader);
        return 0;
    }
    return shader;
}

bool ensureProgram() {
    if (program) return true;
    static const char* vertexSource = R"(
        #version 300 es
        precision highp float;
        layout(location=0) in vec3 aPosition;
        layout(location=1) in vec3 aNormal;
        uniform float uAngle;
        uniform float uTilt;
        uniform float uAspect;
        out vec3 vNormal;
        void main() {
            float cy = cos(uAngle), sy = sin(uAngle);
            vec3 p = vec3(cy*aPosition.x + sy*aPosition.z, aPosition.y, -sy*aPosition.x + cy*aPosition.z);
            vec3 n = vec3(cy*aNormal.x + sy*aNormal.z, aNormal.y, -sy*aNormal.x + cy*aNormal.z);
            float cx = cos(uTilt), sx = sin(uTilt);
            p = vec3(p.x, cx*p.y - sx*p.z, sx*p.y + cx*p.z);
            n = vec3(n.x, cx*n.y - sx*n.z, sx*n.y + cx*n.z);
            p.z -= 3.2;
            float nearPlane = 0.05, farPlane = 100.0, focal = 2.15;
            gl_Position = vec4(focal*p.x/uAspect, focal*p.y,
                ((farPlane+nearPlane)/(nearPlane-farPlane))*p.z + (2.0*farPlane*nearPlane)/(nearPlane-farPlane), -p.z);
            vNormal = normalize(n);
        })";
    static const char* fragmentSource = R"(
        #version 300 es
        precision highp float;
        in vec3 vNormal;
        uniform vec4 uColor;
        out vec4 fragColor;
        void main() {
            vec3 light = normalize(vec3(-0.35, 0.8, 0.5));
            float diffuse = max(dot(normalize(vNormal), light), 0.0);
            float shade = 0.34 + diffuse * 0.66;
            fragColor = vec4(uColor.rgb * shade, uColor.a);
        })";
    GLuint vs = compile(GL_VERTEX_SHADER, vertexSource);
    GLuint fs = compile(GL_FRAGMENT_SHADER, fragmentSource);
    if (!vs || !fs) return false;
    program = glCreateProgram();
    glAttachShader(program, vs);
    glAttachShader(program, fs);
    glLinkProgram(program);
    glDeleteShader(vs);
    glDeleteShader(fs);
    GLint linked = GL_FALSE;
    glGetProgramiv(program, GL_LINK_STATUS, &linked);
    if (!linked) {
        char log[1024]{};
        glGetProgramInfoLog(program, sizeof(log), nullptr, log);
        LOGE("Program link failed: %s", log);
        glDeleteProgram(program);
        program = 0;
        return false;
    }
    angleLocation = glGetUniformLocation(program, "uAngle");
    tiltLocation = glGetUniformLocation(program, "uTilt");
    aspectLocation = glGetUniformLocation(program, "uAspect");
    colorLocation = glGetUniformLocation(program, "uColor");
    return true;
}

void transformPoint(const float matrix[16], const float in[3], float out[3]) {
    out[0] = matrix[0]*in[0] + matrix[4]*in[1] + matrix[8]*in[2] + matrix[12];
    out[1] = matrix[1]*in[0] + matrix[5]*in[1] + matrix[9]*in[2] + matrix[13];
    out[2] = matrix[2]*in[0] + matrix[6]*in[1] + matrix[10]*in[2] + matrix[14];
}

void transformNormal(const float matrix[16], const float in[3], float out[3]) {
    out[0] = matrix[0]*in[0] + matrix[4]*in[1] + matrix[8]*in[2];
    out[1] = matrix[1]*in[0] + matrix[5]*in[1] + matrix[9]*in[2];
    out[2] = matrix[2]*in[0] + matrix[6]*in[1] + matrix[10]*in[2];
    float length = std::sqrt(out[0]*out[0] + out[1]*out[1] + out[2]*out[2]);
    if (length > 0.00001f) { out[0] /= length; out[1] /= length; out[2] /= length; }
}

struct PendingMesh { std::vector<float> data; std::vector<uint32_t> indices; float color[4]; };

void collectNode(cgltf_node* node, std::vector<PendingMesh>& pending,
                 float& minX, float& minY, float& minZ, float& maxX, float& maxY, float& maxZ) {
    if (!node) return;
    float matrix[16];
    cgltf_node_transform_world(node, matrix);
    if (node->mesh) {
        for (cgltf_size p = 0; p < node->mesh->primitives_count; ++p) {
            cgltf_primitive* primitive = &node->mesh->primitives[p];
            if (primitive->type != cgltf_primitive_type_triangles) continue;
            cgltf_accessor* positions = nullptr;
            cgltf_accessor* normals = nullptr;
            for (cgltf_size a = 0; a < primitive->attributes_count; ++a) {
                if (primitive->attributes[a].type == cgltf_attribute_type_position) positions = primitive->attributes[a].data;
                if (primitive->attributes[a].type == cgltf_attribute_type_normal) normals = primitive->attributes[a].data;
            }
            if (!positions || positions->count == 0) continue;
            PendingMesh item;
            item.color[0] = 0.72f; item.color[1] = 0.69f; item.color[2] = 0.64f; item.color[3] = 1.0f;
            if (primitive->material && primitive->material->has_pbr_metallic_roughness) {
                const float* factor = primitive->material->pbr_metallic_roughness.base_color_factor;
                for (int c = 0; c < 4; ++c) item.color[c] = factor[c];
            }
            item.data.reserve(positions->count * 6);
            for (cgltf_size i = 0; i < positions->count; ++i) {
                float source[3]{}, point[3]{}, normal[3] = {0.0f, 1.0f, 0.0f}, worldNormal[3]{};
                cgltf_accessor_read_float(positions, i, source, 3);
                transformPoint(matrix, source, point);
                if (normals) {
                    cgltf_accessor_read_float(normals, i, normal, 3);
                    transformNormal(matrix, normal, worldNormal);
                } else {
                    worldNormal[0] = 0.0f; worldNormal[1] = 1.0f; worldNormal[2] = 0.0f;
                }
                minX = std::min(minX, point[0]); minY = std::min(minY, point[1]); minZ = std::min(minZ, point[2]);
                maxX = std::max(maxX, point[0]); maxY = std::max(maxY, point[1]); maxZ = std::max(maxZ, point[2]);
                item.data.insert(item.data.end(), {point[0], point[1], point[2], worldNormal[0], worldNormal[1], worldNormal[2]});
            }
            if (primitive->indices) {
                item.indices.reserve(primitive->indices->count);
                for (cgltf_size i = 0; i < primitive->indices->count; ++i) item.indices.push_back(static_cast<uint32_t>(cgltf_accessor_read_index(primitive->indices, i)));
            } else {
                item.indices.reserve(positions->count);
                for (cgltf_size i = 0; i < positions->count; ++i) item.indices.push_back(static_cast<uint32_t>(i));
            }
            pending.push_back(std::move(item));
        }
    }
    for (cgltf_size i = 0; i < node->children_count; ++i) collectNode(node->children[i], pending, minX, minY, minZ, maxX, maxY, maxZ);
}

void clearMeshes() {
    for (auto& mesh : meshes) {
        if (mesh.vertices) glDeleteBuffers(1, &mesh.vertices);
        if (mesh.indices) glDeleteBuffers(1, &mesh.indices);
    }
    meshes.clear();
}

bool loadModel(const char* path) {
    if (!ensureProgram()) { setStatus("تعذر تهيئة برنامج الرسم GLES"); return false; }
    cgltf_options options{};
    cgltf_data* data = nullptr;
    cgltf_result result = cgltf_parse_file(&options, path, &data);
    if (result != cgltf_result_success || !data) {
        setStatus("تعذر قراءة ملف glTF/GLB");
        if (data) cgltf_free(data);
        return false;
    }
    result = cgltf_load_buffers(&options, data, path);
    if (result != cgltf_result_success) {
        setStatus("الملف يحتاج ملفات خارجية مرافقة أو يحتوي بيانات غير صالحة");
        cgltf_free(data);
        return false;
    }
    std::vector<PendingMesh> pending;
    float minX = INFINITY, minY = INFINITY, minZ = INFINITY;
    float maxX = -INFINITY, maxY = -INFINITY, maxZ = -INFINITY;
    if (data->scene) {
        for (cgltf_size i = 0; i < data->scene->nodes_count; ++i)
            collectNode(data->scene->nodes[i], pending, minX, minY, minZ, maxX, maxY, maxZ);
    } else {
        for (cgltf_size i = 0; i < data->nodes_count; ++i)
            if (!data->nodes[i].parent && data->nodes[i].mesh)
                collectNode(&data->nodes[i], pending, minX, minY, minZ, maxX, maxY, maxZ);
    }
    cgltf_free(data);
    if (pending.empty() || !std::isfinite(minX)) {
        setStatus("لم أجد مجسمات مثلثية قابلة للعرض في الملف");
        return false;
    }
    clearMeshes();
    const float center[3] = {(minX+maxX)*0.5f, (minY+maxY)*0.5f, (minZ+maxZ)*0.5f};
    const float span = std::max({maxX-minX, maxY-minY, maxZ-minZ, 0.0001f});
    const float scale = 1.8f / span;
    for (auto& item : pending) {
        for (size_t i = 0; i + 5 < item.data.size(); i += 6) {
            item.data[i] = (item.data[i] - center[0]) * scale;
            item.data[i+1] = (item.data[i+1] - center[1]) * scale;
            item.data[i+2] = (item.data[i+2] - center[2]) * scale;
        }
        DrawMesh mesh;
        std::copy(item.color, item.color + 4, mesh.color);
        mesh.indexCount = static_cast<GLsizei>(item.indices.size());
        glGenBuffers(1, &mesh.vertices);
        glBindBuffer(GL_ARRAY_BUFFER, mesh.vertices);
        glBufferData(GL_ARRAY_BUFFER, item.data.size()*sizeof(float), item.data.data(), GL_STATIC_DRAW);
        glGenBuffers(1, &mesh.indices);
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, mesh.indices);
        glBufferData(GL_ELEMENT_ARRAY_BUFFER, item.indices.size()*sizeof(uint32_t), item.indices.data(), GL_STATIC_DRAW);
        meshes.push_back(mesh);
    }
    setStatus("تم تحميل أصل حقيقي — اسحب لتدوير العرض");
    return true;
}
}

extern "C" JNIEXPORT jboolean JNICALL
Java_studio_rakan_nativeapp_MainActivity_nativeLoadModel(JNIEnv* env, jobject, jstring path) {
    const char* chars = env->GetStringUTFChars(path, nullptr);
    bool loaded = loadModel(chars);
    env->ReleaseStringUTFChars(path, chars);
    return loaded ? JNI_TRUE : JNI_FALSE;
}

extern "C" JNIEXPORT void JNICALL
Java_studio_rakan_nativeapp_MainActivity_nativeResize(JNIEnv*, jobject, jint width, jint height) {
    viewportWidth = std::max(1, static_cast<int>(width));
    viewportHeight = std::max(1, static_cast<int>(height));
    glViewport(0, 0, viewportWidth, viewportHeight);
}

extern "C" JNIEXPORT void JNICALL
Java_studio_rakan_nativeapp_MainActivity_nativeRotate(JNIEnv*, jobject, jfloat dx, jfloat dy) {
    orbit += dx * 0.008f;
    tilt = std::clamp(tilt + dy * 0.006f, -0.85f, 0.85f);
}

extern "C" JNIEXPORT void JNICALL
Java_studio_rakan_nativeapp_MainActivity_nativeDraw(JNIEnv*, jobject) {
    glEnable(GL_DEPTH_TEST);
    glDisable(GL_CULL_FACE);
    glClearColor(0.035f, 0.055f, 0.075f, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    if (!program || meshes.empty()) return;
    glUseProgram(program);
    glUniform1f(angleLocation, orbit);
    glUniform1f(tiltLocation, tilt);
    glUniform1f(aspectLocation, static_cast<float>(viewportWidth) / static_cast<float>(viewportHeight));
    for (const auto& mesh : meshes) {
        glUniform4fv(colorLocation, 1, mesh.color);
        glBindBuffer(GL_ARRAY_BUFFER, mesh.vertices);
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, mesh.indices);
        glEnableVertexAttribArray(0);
        glEnableVertexAttribArray(1);
        glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, 6*sizeof(float), nullptr);
        glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, 6*sizeof(float), reinterpret_cast<void*>(3*sizeof(float)));
        glDrawElements(GL_TRIANGLES, mesh.indexCount, GL_UNSIGNED_INT, nullptr);
    }
}

extern "C" JNIEXPORT jstring JNICALL
Java_studio_rakan_nativeapp_MainActivity_nativeStatus(JNIEnv* env, jobject) {
    std::lock_guard<std::mutex> guard(statusMutex);
    return env->NewStringUTF(statusText.c_str());
}
