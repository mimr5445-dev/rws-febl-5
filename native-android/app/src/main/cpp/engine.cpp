#include <jni.h>
#include <GLES3/gl3.h>
#include <android/bitmap.h>
#include <android/log.h>
#define CGLTF_IMPLEMENTATION
#include <cgltf.h>

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <mutex>
#include <string>
#include <vector>

#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, "RakanEngine", __VA_ARGS__)

namespace {
struct DrawMesh {
    GLuint vertices = 0;
    GLuint indices = 0;
    GLuint texture = 0;
    GLuint metallicRoughnessTexture = 0;
    GLuint normalTexture = 0;
    GLsizei indexCount = 0;
    float color[4] = {0.78f, 0.72f, 0.62f, 1.0f};
    float metallic = 0.0f;
    float roughness = 1.0f;
    float normalScale = 1.0f;
    float alphaCutoff = 0.5f;
    cgltf_alpha_mode alphaMode = cgltf_alpha_mode_opaque;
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
GLint hasTextureLocation = -1, textureLocation = -1;
GLint hasMetalRoughTextureLocation = -1, metalRoughTextureLocation = -1;
GLint hasNormalTextureLocation = -1, normalTextureLocation = -1, normalScaleLocation = -1;
GLint alphaModeLocation = -1, alphaCutoffLocation = -1;
GLint zoomLocation = -1;
GLint materialLocation = -1;
int viewportWidth = 1, viewportHeight = 1;
float orbit = 0.0f, tilt = 0.08f, zoom = 1.0f;
constexpr int kMaxJoints = 48;
std::mutex statusMutex;
std::string statusText = "محرك راكان الأصلي — GLES 3";

cgltf_result safeFileRead(const cgltf_memory_options*, const cgltf_file_options* fileOptions,
                          const char* path, cgltf_size* size, void** data) {
    if (!fileOptions || !fileOptions->user_data || !path || !size || !data) return cgltf_result_io_error;
    try {
        const auto& root = *static_cast<const std::filesystem::path*>(fileOptions->user_data);
        std::filesystem::path requested(path);
        if (requested.is_relative()) requested = root / requested;
        const auto resolved = std::filesystem::weakly_canonical(requested);
        const auto relative = resolved.lexically_relative(root);
        if (relative.empty() || *relative.begin() == "..") return cgltf_result_file_not_found;
        std::ifstream stream(resolved, std::ios::binary | std::ios::ate);
        if (!stream) return cgltf_result_file_not_found;
        const auto length = stream.tellg();
        if (length < 0 || static_cast<uint64_t>(length) > 200u * 1024u * 1024u) return cgltf_result_io_error;
        void* contents = std::malloc(static_cast<size_t>(length));
        if (!contents) return cgltf_result_out_of_memory;
        stream.seekg(0);
        if (!stream.read(static_cast<char*>(contents), static_cast<std::streamsize>(length))) {
            std::free(contents);
            return cgltf_result_io_error;
        }
        *size = static_cast<cgltf_size>(length);
        *data = contents;
        return cgltf_result_success;
    } catch (...) {
        return cgltf_result_file_not_found;
    }
}

void safeFileRelease(const cgltf_memory_options*, const cgltf_file_options*, void* data) {
    std::free(data);
}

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
        layout(location=4) in vec2 aUV;
        uniform float uAngle;
        uniform float uTilt;
        uniform float uAspect;
        uniform float uZoom;
        uniform mat4 uNode;
        uniform mat4 uFit;
        uniform mat4 uJoints[48];
        out vec3 vNormal;
        out vec3 vPosition;
        out vec2 vUV;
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
            gl_Position = vec4(focal*uZoom*p.x/uAspect, focal*uZoom*p.y,
                ((farPlane+nearPlane)/(nearPlane-farPlane))*p.z + (2.0*farPlane*nearPlane)/(nearPlane-farPlane), -p.z);
            vNormal = normalize(n);
            vPosition = p;
            vUV = aUV;
        })";
    static const char* fragmentSource = R"(
        #version 300 es
        precision highp float;
        in vec3 vNormal;
        in vec3 vPosition;
        in vec2 vUV;
        uniform vec4 uColor;
        uniform sampler2D uTexture;
        uniform int uHasTexture;
        uniform sampler2D uMetalRoughTexture;
        uniform int uHasMetalRoughTexture;
        uniform sampler2D uNormalTexture;
        uniform int uHasNormalTexture;
        uniform float uNormalScale;
        uniform int uAlphaMode;
        uniform float uAlphaCutoff;
        uniform vec2 uMaterial;
        out vec4 fragColor;
        void main() {
            const float PI = 3.14159265359;
            vec3 N = normalize(vNormal);
            if (uHasNormalTexture == 1) {
                vec3 dp1 = dFdx(vPosition), dp2 = dFdy(vPosition);
                vec2 duv1 = dFdx(vUV), duv2 = dFdy(vUV);
                vec3 T = dp1 * duv2.y - dp2 * duv1.y;
                vec3 B = -dp1 * duv2.x + dp2 * duv1.x;
                float invMax = inversesqrt(max(dot(T,T), dot(B,B)));
                vec3 mapN = texture(uNormalTexture, vUV).xyz * 2.0 - 1.0;
                mapN.xy *= uNormalScale;
                N = normalize(mat3(T * invMax, B * invMax, N) * normalize(mapN));
            }
            vec3 V = vec3(0.0, 0.0, 1.0);
            vec3 L = normalize(vec3(-0.35, 0.8, 0.5));
            vec3 H = normalize(V + L);
            vec4 texel = uHasTexture == 1 ? texture(uTexture, vUV) : vec4(1.0);
            vec3 albedo = pow(max(texel.rgb, vec3(0.0)), vec3(2.2)) * uColor.rgb;
            float alpha = texel.a * uColor.a;
            if (uAlphaMode == 1 && alpha < uAlphaCutoff) discard;
            if (uAlphaMode == 0) alpha = 1.0;
            vec4 metalRough = uHasMetalRoughTexture == 1 ? texture(uMetalRoughTexture, vUV) : vec4(1.0);
            float metallic = clamp(uMaterial.x * metalRough.b, 0.0, 1.0);
            float roughness = clamp(uMaterial.y * metalRough.g, 0.045, 1.0);
            float nDotL = max(dot(N, L), 0.0);
            float nDotV = max(dot(N, V), 0.001);
            float nDotH = max(dot(N, H), 0.0);
            float vDotH = max(dot(V, H), 0.0);
            vec3 f0 = mix(vec3(0.04), albedo, metallic);
            vec3 F = f0 + (1.0 - f0) * pow(1.0 - vDotH, 5.0);
            float a = roughness * roughness;
            float a2 = a * a;
            float d = nDotH * nDotH * (a2 - 1.0) + 1.0;
            float D = a2 / max(PI * d * d, 0.001);
            float k = (roughness + 1.0) * (roughness + 1.0) / 8.0;
            float Gv = nDotV / (nDotV * (1.0 - k) + k);
            float Gl = nDotL / (nDotL * (1.0 - k) + k);
            vec3 specular = D * Gv * Gl * F / max(4.0 * nDotV * nDotL, 0.001);
            vec3 diffuse = (1.0 - F) * (1.0 - metallic) * albedo / PI;
            vec3 color = albedo * 0.12 * (1.0 - metallic * 0.7) + (diffuse + specular) * vec3(3.2) * nDotL;
            color = color / (color + vec3(1.0));
            color = pow(max(color, vec3(0.0)), vec3(1.0 / 2.2));
            fragColor = vec4(color, alpha);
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
    hasTextureLocation = glGetUniformLocation(program, "uHasTexture");
    textureLocation = glGetUniformLocation(program, "uTexture");
    hasMetalRoughTextureLocation = glGetUniformLocation(program, "uHasMetalRoughTexture");
    metalRoughTextureLocation = glGetUniformLocation(program, "uMetalRoughTexture");
    hasNormalTextureLocation = glGetUniformLocation(program, "uHasNormalTexture");
    normalTextureLocation = glGetUniformLocation(program, "uNormalTexture");
    normalScaleLocation = glGetUniformLocation(program, "uNormalScale");
    alphaModeLocation = glGetUniformLocation(program, "uAlphaMode");
    alphaCutoffLocation = glGetUniformLocation(program, "uAlphaCutoff");
    zoomLocation = glGetUniformLocation(program, "uZoom");
    materialLocation = glGetUniformLocation(program, "uMaterial");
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
    float metallic = 0.0f;
    float roughness = 1.0f;
    float normalScale = 1.0f;
    float alphaCutoff = 0.5f;
    cgltf_alpha_mode alphaMode = cgltf_alpha_mode_opaque;
    cgltf_node* node = nullptr;
    cgltf_skin* skin = nullptr;
    cgltf_image* image = nullptr;
    cgltf_image* metallicRoughnessImage = nullptr;
    cgltf_image* normalImage = nullptr;
};

bool decodeBase64(const std::string& input, std::vector<uint8_t>& output) {
    int accumulator = 0, bits = -8;
    for (unsigned char c : input) {
        if (c == '=') break;
        int value = -1;
        if (c >= 'A' && c <= 'Z') value = c - 'A';
        else if (c >= 'a' && c <= 'z') value = c - 'a' + 26;
        else if (c >= '0' && c <= '9') value = c - '0' + 52;
        else if (c == '+') value = 62;
        else if (c == '/') value = 63;
        if (value < 0) continue;
        accumulator = (accumulator << 6) | value;
        bits += 6;
        if (bits >= 0) {
            output.push_back(static_cast<uint8_t>((accumulator >> bits) & 0xff));
            bits -= 8;
            if (output.size() > 64u * 1024u * 1024u) return false;
        }
    }
    return !output.empty();
}

bool readImageBytes(cgltf_image* image, const char* modelPath, const std::filesystem::path& allowedRoot,
                    std::vector<uint8_t>& bytes) {
    if (!image) return false;
    if (image->buffer_view && image->buffer_view->buffer && image->buffer_view->buffer->data) {
        const auto* start = static_cast<const uint8_t*>(image->buffer_view->buffer->data) + image->buffer_view->offset;
        if (!image->buffer_view->size || image->buffer_view->size > 64u * 1024u * 1024u) return false;
        bytes.assign(start, start + image->buffer_view->size);
        return true;
    }
    if (!image->uri) return false;
    const std::string uri(image->uri);
    if (uri.rfind("data:", 0) == 0) {
        const size_t comma = uri.find(',');
        if (comma == std::string::npos || uri.substr(0, comma).find(";base64") == std::string::npos) return false;
        return decodeBase64(uri.substr(comma + 1), bytes);
    }
    std::string relative;
    relative.reserve(uri.size());
    for (size_t i = 0; i < uri.size(); ++i) {
        if (uri[i] == '%' && i + 2 < uri.size()) {
            auto hex = [](char c) -> int {
                if (c >= '0' && c <= '9') return c - '0';
                if (c >= 'a' && c <= 'f') return c - 'a' + 10;
                if (c >= 'A' && c <= 'F') return c - 'A' + 10;
                return -1;
            };
            const int hi = hex(uri[i+1]), lo = hex(uri[i+2]);
            if (hi < 0 || lo < 0) return false;
            relative.push_back(static_cast<char>((hi << 4) | lo));
            i += 2;
        } else relative.push_back(uri[i]);
    }
    if (relative.empty() || relative.find(':') != std::string::npos) return false;
    try {
        const auto directory = std::filesystem::weakly_canonical(std::filesystem::path(modelPath).parent_path());
        const auto file = std::filesystem::weakly_canonical(directory / relative);
        const auto rel = file.lexically_relative(allowedRoot);
        if (rel.empty() || *rel.begin() == ".." || file.is_absolute() == false) return false;
        std::ifstream stream(file, std::ios::binary | std::ios::ate);
        if (!stream) return false;
        const auto size = stream.tellg();
        if (size <= 0 || size > static_cast<std::streamoff>(64u * 1024u * 1024u)) return false;
        bytes.resize(static_cast<size_t>(size));
        stream.seekg(0);
        return static_cast<bool>(stream.read(reinterpret_cast<char*>(bytes.data()), size));
    } catch (...) {
        return false;
    }
}

GLuint uploadTexture(JNIEnv* env, cgltf_image* image, const char* modelPath,
                     const std::filesystem::path& allowedRoot) {
    std::vector<uint8_t> encoded;
    if (!readImageBytes(image, modelPath, allowedRoot, encoded) || encoded.size() > static_cast<size_t>(INT32_MAX)) return 0;
    jclass factory = env->FindClass("android/graphics/BitmapFactory");
    if (!factory) { env->ExceptionClear(); return 0; }
    jmethodID decode = env->GetStaticMethodID(factory, "decodeByteArray", "([BII)Landroid/graphics/Bitmap;");
    if (!decode) { env->DeleteLocalRef(factory); env->ExceptionClear(); return 0; }
    jbyteArray array = env->NewByteArray(static_cast<jsize>(encoded.size()));
    env->SetByteArrayRegion(array, 0, static_cast<jsize>(encoded.size()), reinterpret_cast<const jbyte*>(encoded.data()));
    jobject bitmap = env->CallStaticObjectMethod(factory, decode, array, 0, static_cast<jint>(encoded.size()));
    env->DeleteLocalRef(array);
    env->DeleteLocalRef(factory);
    if (env->ExceptionCheck()) { env->ExceptionClear(); }
    if (!bitmap) return 0;
    AndroidBitmapInfo info{};
    if (AndroidBitmap_getInfo(env, bitmap, &info) != ANDROID_BITMAP_RESULT_SUCCESS ||
        info.width == 0 || info.height == 0 || info.width > 8192 || info.height > 8192 ||
        static_cast<uint64_t>(info.width) * info.height > 32u * 1024u * 1024u ||
        (info.format != ANDROID_BITMAP_FORMAT_RGBA_8888 && info.format != ANDROID_BITMAP_FORMAT_RGB_565)) {
        env->DeleteLocalRef(bitmap);
        return 0;
    }
    void* pixels = nullptr;
    if (AndroidBitmap_lockPixels(env, bitmap, &pixels) != ANDROID_BITMAP_RESULT_SUCCESS || !pixels) {
        env->DeleteLocalRef(bitmap);
        return 0;
    }
    std::vector<uint8_t> rgba(static_cast<size_t>(info.width) * info.height * 4);
    for (uint32_t y = 0; y < info.height; ++y) {
        const auto* row = static_cast<const uint8_t*>(pixels) + static_cast<size_t>(y) * info.stride;
        auto* dst = rgba.data() + static_cast<size_t>(y) * info.width * 4;
        if (info.format == ANDROID_BITMAP_FORMAT_RGBA_8888) {
            std::copy(row, row + static_cast<size_t>(info.width) * 4, dst);
        } else if (info.format == ANDROID_BITMAP_FORMAT_RGB_565) {
            const auto* src = reinterpret_cast<const uint16_t*>(row);
            for (uint32_t x = 0; x < info.width; ++x) {
                const uint16_t pixel = src[x];
                dst[x*4] = static_cast<uint8_t>(((pixel >> 11) & 31) * 255 / 31);
                dst[x*4+1] = static_cast<uint8_t>(((pixel >> 5) & 63) * 255 / 63);
                dst[x*4+2] = static_cast<uint8_t>((pixel & 31) * 255 / 31);
                dst[x*4+3] = 255;
            }
        }
    }
    AndroidBitmap_unlockPixels(env, bitmap);
    env->DeleteLocalRef(bitmap);
    GLuint texture = 0;
    glGenTextures(1, &texture);
    glBindTexture(GL_TEXTURE_2D, texture);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_REPEAT);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_REPEAT);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, static_cast<GLsizei>(info.width), static_cast<GLsizei>(info.height), 0, GL_RGBA, GL_UNSIGNED_BYTE, rgba.data());
    glGenerateMipmap(GL_TEXTURE_2D);
    return texture;
}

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
            cgltf_accessor* texCoords = nullptr;
            cgltf_accessor* jointIndices = nullptr;
            cgltf_accessor* jointWeights = nullptr;
            for (cgltf_size a = 0; a < primitive->attributes_count; ++a) {
                if (primitive->attributes[a].type == cgltf_attribute_type_position) positions = primitive->attributes[a].data;
                if (primitive->attributes[a].type == cgltf_attribute_type_normal) normals = primitive->attributes[a].data;
                if (primitive->attributes[a].type == cgltf_attribute_type_texcoord && primitive->attributes[a].index == 0) texCoords = primitive->attributes[a].data;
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
                item.metallic = primitive->material->pbr_metallic_roughness.metallic_factor;
                item.roughness = primitive->material->pbr_metallic_roughness.roughness_factor;
                auto* view = &primitive->material->pbr_metallic_roughness.base_color_texture;
                if (view->texture && view->texcoord == 0) item.image = view->texture->image;
                auto* materialView = &primitive->material->pbr_metallic_roughness.metallic_roughness_texture;
                if (materialView->texture && materialView->texcoord == 0)
                    item.metallicRoughnessImage = materialView->texture->image;
            }
            if (primitive->material) {
                item.alphaMode = primitive->material->alpha_mode;
                item.alphaCutoff = primitive->material->alpha_cutoff;
                auto* normalView = &primitive->material->normal_texture;
                if (normalView->texture && normalView->texcoord == 0) {
                    item.normalImage = normalView->texture->image;
                    item.normalScale = primitive->material->normal_scale;
                }
            }
            item.data.reserve(positions->count * 16);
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
                float uv[2] = {0.0f, 0.0f};
                if (texCoords) cgltf_accessor_read_float(texCoords, i, uv, 2);
                item.data.insert(item.data.end(), {source[0],source[1],source[2],normal[0],normal[1],normal[2],
                    static_cast<float>(joints[0]),static_cast<float>(joints[1]),static_cast<float>(joints[2]),static_cast<float>(joints[3]),
                    weights[0],weights[1],weights[2],weights[3],uv[0],uv[1]});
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
        if (mesh.texture) glDeleteTextures(1, &mesh.texture);
        if (mesh.metallicRoughnessTexture) glDeleteTextures(1, &mesh.metallicRoughnessTexture);
        if (mesh.normalTexture) glDeleteTextures(1, &mesh.normalTexture);
    }
    meshes.clear();
}

bool loadModel(JNIEnv* env, const char* path, const char* rootPath) {
    if (!ensureProgram()) { setStatus("تعذر تهيئة برنامج الرسم GLES"); return false; }
    cgltf_options options{};
    std::filesystem::path readRoot;
    try {
        readRoot = std::filesystem::weakly_canonical(std::filesystem::path(rootPath));
    } catch (...) {
        setStatus("مسار ملف النموذج غير صالح");
        return false;
    }
    options.file.read = safeFileRead;
    options.file.release = safeFileRelease;
    options.file.user_data = &readRoot;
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
    animationPlaying = true;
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
        mesh.texture = uploadTexture(env, item.image, path, readRoot);
        mesh.metallicRoughnessTexture = uploadTexture(env, item.metallicRoughnessImage, path, readRoot);
        mesh.normalTexture = uploadTexture(env, item.normalImage, path, readRoot);
        mesh.metallic = item.metallic;
        mesh.roughness = item.roughness;
        mesh.normalScale = item.normalScale;
        mesh.alphaMode = item.alphaMode;
        mesh.alphaCutoff = item.alphaCutoff;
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
    std::stable_sort(meshes.begin(), meshes.end(), [](const DrawMesh& a, const DrawMesh& b) {
        return a.alphaMode != cgltf_alpha_mode_blend && b.alphaMode == cgltf_alpha_mode_blend;
    });
    previousFrame = std::chrono::steady_clock::now();
    const auto textureCount = std::count_if(meshes.begin(), meshes.end(), [](const DrawMesh& mesh) {
        return mesh.texture != 0;
    }) + std::count_if(meshes.begin(), meshes.end(), [](const DrawMesh& mesh) {
        return mesh.metallicRoughnessTexture != 0;
    }) + std::count_if(meshes.begin(), meshes.end(), [](const DrawMesh& mesh) {
        return mesh.normalTexture != 0;
    });
    std::string loadedStatus = "تم تحميل الأصل: مجسمات " + std::to_string(meshes.size()) + "، خرائط خامات " + std::to_string(textureCount);
    if (activeAnimation && animationDuration > 0.0f)
        loadedStatus += "، حركة " + std::to_string(activeAnimation->channels_count) + " قناة";
    else
        loadedStatus += "، بلا حركة";
    setStatus(loadedStatus);
    return true;
}
}

extern "C" JNIEXPORT jboolean JNICALL
Java_studio_rakan_nativeapp_MainActivity_nativeLoadModel(JNIEnv* env, jobject, jstring path, jstring rootPath) {
    const char* chars = env->GetStringUTFChars(path, nullptr);
    const char* rootChars = env->GetStringUTFChars(rootPath, nullptr);
    bool loaded = loadModel(env, chars, rootChars);
    env->ReleaseStringUTFChars(path, chars);
    env->ReleaseStringUTFChars(rootPath, rootChars);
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
Java_studio_rakan_nativeapp_MainActivity_nativeZoom(JNIEnv*, jobject, jfloat delta) {
    zoom = std::clamp(zoom + delta * 0.004f, 0.35f, 3.2f);
}

extern "C" JNIEXPORT void JNICALL
Java_studio_rakan_nativeapp_MainActivity_nativeResetCamera(JNIEnv*, jobject) {
    orbit = 0.0f;
    tilt = 0.08f;
    zoom = 1.0f;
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
    glUniform1f(zoomLocation, zoom);
    glUniformMatrix4fv(fitLocation,1,GL_FALSE,fitMatrix.data());
    const Matrix identity=identityMatrix();
    for (const auto& mesh : meshes) {
        const bool transparent = mesh.alphaMode == cgltf_alpha_mode_blend;
        if (transparent) {
            glEnable(GL_BLEND);
            glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
            glDepthMask(GL_FALSE);
        } else {
            glDisable(GL_BLEND);
            glDepthMask(GL_TRUE);
        }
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
        glUniform2f(materialLocation, mesh.metallic, mesh.roughness);
        glUniform1i(alphaModeLocation, static_cast<GLint>(mesh.alphaMode));
        glUniform1f(alphaCutoffLocation, mesh.alphaCutoff);
        glUniform1i(hasTextureLocation, mesh.texture ? 1 : 0);
        glUniform1i(textureLocation, 0);
        glActiveTexture(GL_TEXTURE0);
        glBindTexture(GL_TEXTURE_2D, mesh.texture);
        glUniform1i(hasMetalRoughTextureLocation, mesh.metallicRoughnessTexture ? 1 : 0);
        glUniform1i(metalRoughTextureLocation, 1);
        glActiveTexture(GL_TEXTURE1);
        glBindTexture(GL_TEXTURE_2D, mesh.metallicRoughnessTexture);
        glUniform1i(hasNormalTextureLocation, mesh.normalTexture ? 1 : 0);
        glUniform1i(normalTextureLocation, 2);
        glUniform1f(normalScaleLocation, mesh.normalScale);
        glActiveTexture(GL_TEXTURE2);
        glBindTexture(GL_TEXTURE_2D, mesh.normalTexture);
        glUniformMatrix4fv(nodeLocation,1,GL_FALSE,nodeWorld.data());
        glUniformMatrix4fv(jointsLocation,kMaxJoints,GL_FALSE,jointMatrices[0].data());
        glBindBuffer(GL_ARRAY_BUFFER, mesh.vertices);
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, mesh.indices);
        glEnableVertexAttribArray(0);
        glEnableVertexAttribArray(1);
        constexpr GLsizei stride=16*sizeof(float);
        glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, stride, nullptr);
        glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, stride, reinterpret_cast<void*>(3*sizeof(float)));
        glVertexAttribPointer(2, 4, GL_FLOAT, GL_FALSE, stride, reinterpret_cast<void*>(6*sizeof(float)));
        glVertexAttribPointer(3, 4, GL_FLOAT, GL_FALSE, stride, reinterpret_cast<void*>(10*sizeof(float)));
        glEnableVertexAttribArray(4);
        glVertexAttribPointer(4, 2, GL_FLOAT, GL_FALSE, stride, reinterpret_cast<void*>(14*sizeof(float)));
        glDrawElements(GL_TRIANGLES, mesh.indexCount, GL_UNSIGNED_INT, nullptr);
    }
    glDisable(GL_BLEND);
    glDepthMask(GL_TRUE);
}

extern "C" JNIEXPORT jstring JNICALL
Java_studio_rakan_nativeapp_MainActivity_nativeStatus(JNIEnv* env, jobject) {
    std::lock_guard<std::mutex> guard(statusMutex);
    return env->NewStringUTF(statusText.c_str());
}
