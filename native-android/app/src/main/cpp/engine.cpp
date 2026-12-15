#include <jni.h>
#include <GLES3/gl3.h>
#include <android/log.h>
#define CGLTF_IMPLEMENTATION
#include <cgltf.h>

#include <algorithm>
#include <array>
#include <chrono>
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
    cgltf_node* node = nullptr;
    cgltf_skin* skin = nullptr;
};

std::vector<DrawMesh> meshes;
cgltf_data* modelData = nullptr;
cgltf_animation* activeAnimation = nullptr;
float animationDuration = 0.0f;
float animationTime = 0.0f;
bool animationPlaying = true;
std::chrono::steady_clock::time_point previousFrame{};
std::array<float, 16> fitMatrix{};
GLuint program = 0;
GLint angleLocation = -1, tiltLocation = -1, aspectLocation = -1, colorLocation = -1;
GLint nodeLocation = -1, fitLocation = -1, jointsLocation = -1;
int viewportWidth = 1, viewportHeight = 1;
float orbit = 0.0f, tilt = 0.08f;
constexpr int kMaxJoints = 48;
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
        layout(location=2) in vec4 aJoints;
        layout(location=3) in vec4 aWeights;
        uniform float uAngle;
        uniform float uTilt;
        uniform float uAspect;
        uniform mat4 uNode;
        uniform mat4 uFit;
        uniform mat4 uJoints[48];
        out vec3 vNormal;
        void main() {
            mat4 skin = uJoints[int(aJoints.x)] * aWeights.x +
                        uJoints[int(aJoints.y)] * aWeights.y +
                        uJoints[int(aJoints.z)] * aWeights.z +
                        uJoints[int(aJoints.w)] * aWeights.w;
            vec4 fitted = uFit * uNode * skin * vec4(aPosition, 1.0);
            vec3 fittedNormal = mat3(uFit * uNode * skin) * aNormal;
            float cy = cos(uAngle), sy = sin(uAngle);
            vec3 p = vec3(cy*fitted.x + sy*fitted.z, fitted.y, -sy*fitted.x + cy*fitted.z);
            vec3 n = vec3(cy*fittedNormal.x + sy*fittedNormal.z, fittedNormal.y, -sy*fittedNormal.x + cy*fittedNormal.z);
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
    nodeLocation = glGetUniformLocation(program, "uNode");
    fitLocation = glGetUniformLocation(program, "uFit");
    jointsLocation = glGetUniformLocation(program, "uJoints[0]");
    return true;
}

using Matrix = std::array<float, 16>;

Matrix identityMatrix() {
    Matrix result{};
    result[0] = result[5] = result[10] = result[15] = 1.0f;
    return result;
}

Matrix multiply(const Matrix& a, const Matrix& b) {
    Matrix result{};
    for (int col = 0; col < 4; ++col)
        for (int row = 0; row < 4; ++row)
            for (int k = 0; k < 4; ++k)
                result[col*4+row] += a[k*4+row] * b[col*4+k];
    return result;
}

bool inverse(const Matrix& input, Matrix& output) {
    double a[4][8]{};
    for (int row = 0; row < 4; ++row) {
        for (int col = 0; col < 4; ++col) a[row][col] = input[col*4+row];
        a[row][row+4] = 1.0;
    }
    for (int col = 0; col < 4; ++col) {
        int pivot = col;
        for (int row = col+1; row < 4; ++row)
            if (std::abs(a[row][col]) > std::abs(a[pivot][col])) pivot = row;
        if (std::abs(a[pivot][col]) < 1e-10) return false;
        if (pivot != col) for (int k = 0; k < 8; ++k) std::swap(a[pivot][k], a[col][k]);
        const double divisor = a[col][col];
        for (int k = 0; k < 8; ++k) a[col][k] /= divisor;
        for (int row = 0; row < 4; ++row) if (row != col) {
            const double factor = a[row][col];
            for (int k = 0; k < 8; ++k) a[row][k] -= factor * a[col][k];
        }
    }
    for (int row = 0; row < 4; ++row)
        for (int col = 0; col < 4; ++col) output[col*4+row] = static_cast<float>(a[row][col+4]);
    return true;
}

struct NodePose { float t[3], r[4], s[3]; bool animated = false; };

Matrix poseMatrix(const NodePose& pose) {
    const float x=pose.r[0], y=pose.r[1], z=pose.r[2], w=pose.r[3];
    const float x2=x+x, y2=y+y, z2=z+z;
    const float xx=x*x2, xy=x*y2, xz=x*z2;
    const float yy=y*y2, yz=y*z2, zz=z*z2;
    const float wx=w*x2, wy=w*y2, wz=w*z2;
    Matrix m{};
    m[0]=(1-(yy+zz))*pose.s[0]; m[1]=(xy+wz)*pose.s[0]; m[2]=(xz-wy)*pose.s[0];
    m[4]=(xy-wz)*pose.s[1]; m[5]=(1-(xx+zz))*pose.s[1]; m[6]=(yz+wx)*pose.s[1];
    m[8]=(xz+wy)*pose.s[2]; m[9]=(yz-wx)*pose.s[2]; m[10]=(1-(xx+yy))*pose.s[2];
    m[12]=pose.t[0]; m[13]=pose.t[1]; m[14]=pose.t[2]; m[15]=1.0f;
    return m;
}

cgltf_size nodeIndex(const cgltf_node* node) {
    return modelData && node ? static_cast<cgltf_size>(node - modelData->nodes) : 0;
}

void computeNodeWorld(cgltf_node* node, const std::vector<Matrix>& local,
                      std::vector<Matrix>& world, std::vector<uint8_t>& ready) {
    const cgltf_size index = nodeIndex(node);
    if (ready[index]) return;
    world[index] = node->parent ? multiply(world[nodeIndex(node->parent)], local[index]) : local[index];
    ready[index] = 1;
    for (cgltf_size i = 0; i < node->children_count; ++i)
        computeNodeWorld(node->children[i], local, world, ready);
}

void sampleChannel(const cgltf_animation_channel* channel, float time, NodePose& pose) {
    const cgltf_animation_sampler* sampler = channel->sampler;
    if (!sampler || !sampler->input || !sampler->output || sampler->input->count == 0) return;
    const cgltf_size count = sampler->input->count;
    cgltf_size left = 0, right = 0;
    float blend = 0.0f;
    float firstTime = 0.0f, lastTime = 0.0f;
    cgltf_accessor_read_float(sampler->input, 0, &firstTime, 1);
    cgltf_accessor_read_float(sampler->input, count-1, &lastTime, 1);
    if (time <= firstTime) left = right = 0;
    else if (time >= lastTime) left = right = count-1;
    else {
        for (cgltf_size i = 0; i+1 < count; ++i) {
            float a=0.0f, b=0.0f;
            cgltf_accessor_read_float(sampler->input, i, &a, 1);
            cgltf_accessor_read_float(sampler->input, i+1, &b, 1);
            if (time >= a && time <= b) { left=i; right=i+1; blend=(time-a)/std::max(0.000001f,b-a); break; }
        }
    }
    if (sampler->interpolation == cgltf_interpolation_type_step) blend = 0.0f;
    const int components = channel->target_path == cgltf_animation_path_type_rotation ? 4 : 3;
    float a[4]{}, b[4]{};
    cgltf_accessor_read_float(sampler->output, left, a, components);
    cgltf_accessor_read_float(sampler->output, right, b, components);
    float* destination = channel->target_path == cgltf_animation_path_type_translation ? pose.t :
                         channel->target_path == cgltf_animation_path_type_scale ? pose.s : pose.r;
    if (channel->target_path == cgltf_animation_path_type_rotation) {
        float dot = a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];
        if (dot < 0.0f) { dot=-dot; for (int i=0;i<4;++i) b[i]=-b[i]; }
        for (int i=0;i<4;++i) destination[i]=a[i]+(b[i]-a[i])*blend;
        const float norm=std::sqrt(destination[0]*destination[0]+destination[1]*destination[1]+destination[2]*destination[2]+destination[3]*destination[3]);
        if (norm > 0.00001f) for (int i=0;i<4;++i) destination[i]/=norm;
    } else for (int i=0;i<3;++i) destination[i]=a[i]+(b[i]-a[i])*blend;
    pose.animated = true;
}

void evaluatePose(std::vector<Matrix>& local, std::vector<Matrix>& world) {
    if (!modelData) return;
    std::vector<NodePose> poses(modelData->nodes_count);
    for (cgltf_size i=0;i<modelData->nodes_count;++i) {
        const cgltf_node* node=&modelData->nodes[i];
        auto& pose=poses[i];
        pose.t[0]=node->has_translation?node->translation[0]:0.0f;
        pose.t[1]=node->has_translation?node->translation[1]:0.0f;
        pose.t[2]=node->has_translation?node->translation[2]:0.0f;
        pose.r[0]=node->has_rotation?node->rotation[0]:0.0f;
        pose.r[1]=node->has_rotation?node->rotation[1]:0.0f;
        pose.r[2]=node->has_rotation?node->rotation[2]:0.0f;
        pose.r[3]=node->has_rotation?node->rotation[3]:1.0f;
        pose.s[0]=node->has_scale?node->scale[0]:1.0f;
        pose.s[1]=node->has_scale?node->scale[1]:1.0f;
        pose.s[2]=node->has_scale?node->scale[2]:1.0f;
    }
    if (activeAnimation && animationDuration > 0.0f) {
        const float time=std::fmod(std::max(0.0f,animationTime),animationDuration);
        for (cgltf_size i=0;i<activeAnimation->channels_count;++i) {
            const auto& channel=activeAnimation->channels[i];
            if (channel.target_node && channel.target_path != cgltf_animation_path_type_weights)
                sampleChannel(&channel,time,poses[nodeIndex(channel.target_node)]);
        }
    }
    local.resize(modelData->nodes_count);
    world.assign(modelData->nodes_count, identityMatrix());
    std::vector<uint8_t> ready(modelData->nodes_count,0);
    for (cgltf_size i=0;i<modelData->nodes_count;++i) {
        if (poses[i].animated) local[i]=poseMatrix(poses[i]);
        else {
            float matrix[16]{};
            cgltf_node_transform_local(&modelData->nodes[i],matrix);
            std::copy(matrix,matrix+16,local[i].begin());
        }
    }
    for (cgltf_size i=0;i<modelData->nodes_count;++i)
        if (!modelData->nodes[i].parent) computeNodeWorld(&modelData->nodes[i],local,world,ready);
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

struct PendingMesh {
    std::vector<float> data;
    std::vector<uint32_t> indices;
    float color[4];
    cgltf_node* node = nullptr;
    cgltf_skin* skin = nullptr;
};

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
            cgltf_accessor* jointIndices = nullptr;
            cgltf_accessor* jointWeights = nullptr;
            for (cgltf_size a = 0; a < primitive->attributes_count; ++a) {
                if (primitive->attributes[a].type == cgltf_attribute_type_position) positions = primitive->attributes[a].data;
                if (primitive->attributes[a].type == cgltf_attribute_type_normal) normals = primitive->attributes[a].data;
                if (primitive->attributes[a].type == cgltf_attribute_type_joints && primitive->attributes[a].index == 0) jointIndices = primitive->attributes[a].data;
                if (primitive->attributes[a].type == cgltf_attribute_type_weights && primitive->attributes[a].index == 0) jointWeights = primitive->attributes[a].data;
            }
            if (!positions || positions->count == 0) continue;
            PendingMesh item;
            item.node = node;
            item.skin = node->skin;
            item.color[0] = 0.72f; item.color[1] = 0.69f; item.color[2] = 0.64f; item.color[3] = 1.0f;
            if (primitive->material && primitive->material->has_pbr_metallic_roughness) {
                const float* factor = primitive->material->pbr_metallic_roughness.base_color_factor;
                for (int c = 0; c < 4; ++c) item.color[c] = factor[c];
            }
            item.data.reserve(positions->count * 14);
            for (cgltf_size i = 0; i < positions->count; ++i) {
                float source[3]{}, point[3]{}, normal[3] = {0.0f, 1.0f, 0.0f};
                cgltf_accessor_read_float(positions, i, source, 3);
                transformPoint(matrix, source, point);
                if (normals) cgltf_accessor_read_float(normals, i, normal, 3);
                minX = std::min(minX, point[0]); minY = std::min(minY, point[1]); minZ = std::min(minZ, point[2]);
                maxX = std::max(maxX, point[0]); maxY = std::max(maxY, point[1]); maxZ = std::max(maxZ, point[2]);
                cgltf_uint joints[4]{};
                float weights[4] = {1.0f,0.0f,0.0f,0.0f};
                if (jointIndices && jointWeights) {
                    cgltf_accessor_read_uint(jointIndices,i,joints,4);
                    cgltf_accessor_read_float(jointWeights,i,weights,4);
                }
                float total=weights[0]+weights[1]+weights[2]+weights[3];
                if (total < 0.00001f) { joints[0]=0; weights[0]=1; weights[1]=weights[2]=weights[3]=0; total=1; }
                for (float& weight : weights) weight /= total;
                item.data.insert(item.data.end(), {source[0],source[1],source[2],normal[0],normal[1],normal[2],
                    static_cast<float>(joints[0]),static_cast<float>(joints[1]),static_cast<float>(joints[2]),static_cast<float>(joints[3]),
                    weights[0],weights[1],weights[2],weights[3]});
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
    if (pending.empty() || !std::isfinite(minX)) {
        setStatus("لم أجد مجسمات مثلثية قابلة للعرض في الملف");
        cgltf_free(data);
        return false;
    }
    for (const auto& item : pending) {
        if (item.skin && item.skin->joints_count > kMaxJoints) {
            setStatus("الهيكل أكبر من حد النموذج الأولي (48 عظمة)");
            cgltf_free(data);
            return false;
        }
    }
    clearMeshes();
    if (modelData) cgltf_free(modelData);
    modelData = data;
    const float center[3] = {(minX+maxX)*0.5f, (minY+maxY)*0.5f, (minZ+maxZ)*0.5f};
    const float span = std::max({maxX-minX, maxY-minY, maxZ-minZ, 0.0001f});
    const float scale = 1.8f / span;
    fitMatrix = identityMatrix();
    fitMatrix[0] = fitMatrix[5] = fitMatrix[10] = scale;
    fitMatrix[12] = -center[0]*scale;
    fitMatrix[13] = -center[1]*scale;
    fitMatrix[14] = -center[2]*scale;
    activeAnimation = modelData->animations_count > 0 ? &modelData->animations[0] : nullptr;
    animationDuration = 0.0f;
    animationTime = 0.0f;
    if (activeAnimation) {
        for (cgltf_size i=0;i<activeAnimation->samplers_count;++i) {
            const auto* input=activeAnimation->samplers[i].input;
            if (input && input->count) {
                float last=0.0f;
                cgltf_accessor_read_float(input,input->count-1,&last,1);
                animationDuration=std::max(animationDuration,last);
            }
        }
    }
    for (auto& item : pending) {
        DrawMesh mesh;
        mesh.node = item.node;
        mesh.skin = item.skin;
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
    previousFrame = std::chrono::steady_clock::now();
    setStatus(activeAnimation ? "تم تحميل الشخصية — الحركة الهيكلية تعمل، اسحب لتدويرها" : "تم تحميل أصل حقيقي — اسحب لتدوير العرض");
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

extern "C" JNIEXPORT jboolean JNICALL
Java_studio_rakan_nativeapp_MainActivity_nativeToggleAnimation(JNIEnv*, jobject) {
    animationPlaying = !animationPlaying;
    previousFrame = std::chrono::steady_clock::now();
    return animationPlaying ? JNI_TRUE : JNI_FALSE;
}

extern "C" JNIEXPORT void JNICALL
Java_studio_rakan_nativeapp_MainActivity_nativeDraw(JNIEnv*, jobject) {
    const auto now=std::chrono::steady_clock::now();
    float delta=0.0f;
    if (previousFrame.time_since_epoch().count() != 0)
        delta=std::clamp(std::chrono::duration<float>(now-previousFrame).count(),0.0f,0.05f);
    previousFrame=now;
    if (animationPlaying && activeAnimation) animationTime += delta;

    glEnable(GL_DEPTH_TEST);
    glDisable(GL_CULL_FACE);
    glClearColor(0.035f, 0.055f, 0.075f, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    if (!program || meshes.empty()) return;
    std::vector<Matrix> local, world;
    evaluatePose(local,world);
    glUseProgram(program);
    glUniform1f(angleLocation, orbit);
    glUniform1f(tiltLocation, tilt);
    glUniform1f(aspectLocation, static_cast<float>(viewportWidth) / static_cast<float>(viewportHeight));
    glUniformMatrix4fv(fitLocation,1,GL_FALSE,fitMatrix.data());
    const Matrix identity=identityMatrix();
    for (const auto& mesh : meshes) {
        Matrix nodeWorld=world[nodeIndex(mesh.node)];
        Matrix inverseNode=identity;
        inverse(nodeWorld,inverseNode);
        std::array<Matrix,kMaxJoints> jointMatrices;
        jointMatrices.fill(identity);
        if (mesh.skin) {
            for (cgltf_size i=0;i<mesh.skin->joints_count;++i) {
                Matrix jointWorld=world[nodeIndex(mesh.skin->joints[i])];
                Matrix inverseBind=identity;
                if (mesh.skin->inverse_bind_matrices)
                    cgltf_accessor_read_float(mesh.skin->inverse_bind_matrices,i,inverseBind.data(),16);
                jointMatrices[i]=multiply(inverseNode,multiply(jointWorld,inverseBind));
            }
        }
        glUniform4fv(colorLocation, 1, mesh.color);
        glUniformMatrix4fv(nodeLocation,1,GL_FALSE,nodeWorld.data());
        glUniformMatrix4fv(jointsLocation,kMaxJoints,GL_FALSE,jointMatrices[0].data());
        glBindBuffer(GL_ARRAY_BUFFER, mesh.vertices);
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, mesh.indices);
        glEnableVertexAttribArray(0);
        glEnableVertexAttribArray(1);
        constexpr GLsizei stride=14*sizeof(float);
        glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, stride, nullptr);
        glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, stride, reinterpret_cast<void*>(3*sizeof(float)));
        glVertexAttribPointer(2, 4, GL_FLOAT, GL_FALSE, stride, reinterpret_cast<void*>(6*sizeof(float)));
        glVertexAttribPointer(3, 4, GL_FLOAT, GL_FALSE, stride, reinterpret_cast<void*>(10*sizeof(float)));
        glDrawElements(GL_TRIANGLES, mesh.indexCount, GL_UNSIGNED_INT, nullptr);
    }
}

extern "C" JNIEXPORT jstring JNICALL
Java_studio_rakan_nativeapp_MainActivity_nativeStatus(JNIEnv* env, jobject) {
    std::lock_guard<std::mutex> guard(statusMutex);
    return env->NewStringUTF(statusText.c_str());
}
