// NSR Prism liquid glass, for the dock, menus, panels and app windows.
// Copyright 2026 NS (Nisulrocks Studios). Part of NSR's cosmic-comp patch set, GPL-3.0-only.
//
// The surface is a slab of glass floating `depth` px above whatever lies behind it, with a convex
// rounded rim. Looking straight down, a ray meets the flat middle head on and goes straight
// through; on the rim it meets a slope, bends (Snell's law) and lands further inside. The strip
// along the edge therefore shows the content behind the glass compressed and flipped, which is
// what makes it read as a lens and not as a blurred panel. Red bends least and blue most.
//
// The rim always shows the sharp picture. Where text sits on the glass (windows, menus) the flat
// middle reads a small softened copy instead, so that words behind do not mix with words on top.
//
// Cost: the flat middle takes one texture sample and next to no maths.
// Only the rim, `bezel` px wide, pays for refraction. tools/glass-lab runs this same file in a browser.

#version 100

//_DEFINES_

#if defined(EXTERNAL)
#extension GL_OES_EGL_image_external : require
#endif

precision highp float;
#if defined(EXTERNAL)
uniform samplerExternalOES tex;
#else
uniform sampler2D tex;
#endif

uniform float alpha;
varying vec2 v_coords;

#if defined(DEBUG_FLAGS)
uniform float tint;
#endif

uniform vec2 geo_size;      // glass size, logical px
uniform vec4 corner_radius; // top-left, top-right, bottom-right, bottom-left
uniform mat3 input_to_geo;  // texture coords -> normalised glass coords
uniform vec2 ext_size;      // size of the captured (extended) area, logical px
uniform vec4 glass_shape;   // x: rim width px, y: depth px, z: 1 / refractive index, w: dispersion
uniform vec4 glass_light;   // x: rim light, y: sheen, z: brightness, w: saturation
uniform vec2 glass_body;    // x: edge reflection, y: edge darkening
uniform vec4 glass_tint;    // rgb: body colour, a: how much of it in the flat middle
uniform sampler2D soft;     // the softened copy, half the size of `tex`
uniform float glass_soft;   // 1 if the flat middle uses it

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const vec2 LIGHT = vec2(-0.6, -0.8); // from the upper left

float corner_for(vec2 p) {
    if (p.x < 0.0) {
        return p.y < 0.0 ? corner_radius.x : corner_radius.w;
    }
    return p.y < 0.0 ? corner_radius.y : corner_radius.z;
}

// Signed distance to a rounded rectangle, negative inside. q = |p| - half size + r.
float rounded(vec2 q, float r) {
    return min(max(q.x, q.y), 0.0) + length(max(q, vec2(0.0))) - r;
}

// Colour of the glass itself. Bright backdrops get more of the tint than dark ones (the other
// way round for light glass), so text on top stays readable without greying everything out.
vec3 body(vec3 c, float amount) {
    float luma = dot(c, LUMA);
    c = mix(vec3(luma), c, glass_light.w) * glass_light.z;
    float clash = abs(luma - dot(glass_tint.rgb, LUMA));
    return mix(c, glass_tint.rgb, clamp(glass_tint.a * amount * (0.75 + 2.0 * clash * clash), 0.0, 1.0));
}

void main() {
    vec2 half_size = geo_size * 0.5;
    vec2 p = (input_to_geo * vec3(v_coords, 1.0)).xy * geo_size - half_size;
    float limit = min(half_size.x, half_size.y);
    float r = min(corner_for(p), limit);
    vec2 a = abs(p) - half_size;
    float d = rounded(a + r, r);
    if (alpha <= 0.0 || d > 0.5) {
        discard;
    }

    float bezel = min(glass_shape.x, limit);
    // The rim's curve needs a corner at least as round as it is wide, or it would show a crease.
    float ro = min(max(r, bezel * 1.25), limit);
    vec2 q = a + ro;
    float s = bezel > 0.5 ? clamp(1.0 + rounded(q, ro) / bezel, 0.0, 1.0) : 0.0;

    vec3 color;
    if (s <= 0.0) {
        color = body(glass_soft > 0.5 ? texture2D(soft, v_coords).rgb : texture2D(tex, v_coords).rgb, 1.0);
    } else {
        // Direction towards the nearest edge.
        vec2 side = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
        vec2 n = (q.x > 0.0 && q.y > 0.0) ? normalize(q) * side
               : (q.x > q.y ? vec2(side.x, 0.0) : vec2(0.0, side.y));

        // Rim profile: superellipse h = (1 - s^3)^(1/3), s = 0 on the flat, 1 at the edge.
        float s2 = s * s;
        float h = pow(max(1.0 - s2 * s, 0.0005), 0.33333);
        float slope = s2 / (h * h);

        // Snell: angle of incidence i, refracted angle t, the ray leans inwards by i - t.
        float ci = inversesqrt(1.0 + slope * slope);
        float si = slope * ci;
        float st = si * glass_shape.z;
        float ct = sqrt(1.0 - st * st);
        float lean = (si * ct - ci * st) / (ci * ct + si * st);
        vec2 shift = -n * lean * (min(glass_shape.y, limit * 0.9) + bezel * h) / ext_size;

        vec3 c;
        if (glass_shape.w > 0.0) {
            // Four looks along the bend, from red to blue. They overlap, so fine print behind the
            // rim melts into a line instead of breaking up into coloured dots.
            vec2 spread = shift * glass_shape.w * 0.6667;
            vec2 at = v_coords + shift;
            c = texture2D(tex, at - 1.5 * spread).rgb * vec3(0.50, 0.12, 0.00)
              + texture2D(tex, at - 0.5 * spread).rgb * vec3(0.35, 0.38, 0.15)
              + texture2D(tex, at + 0.5 * spread).rgb * vec3(0.15, 0.38, 0.35)
              + texture2D(tex, at + 1.5 * spread).rgb * vec3(0.00, 0.12, 0.50);
        } else {
            c = texture2D(tex, v_coords + shift).rgb;
        }
        if (glass_soft > 0.5 && s < 0.45) {
            c = mix(texture2D(soft, v_coords + shift).rgb, c, smoothstep(0.0, 0.45, s));
        }

        // Seen at a grazing angle the edge is a mirror of what lies just outside.
        float s4 = s2 * s2;
        if (glass_body.x > 0.0) {
            vec3 outside = texture2D(tex, v_coords + n * (4.0 + 20.0 * s) / ext_size).rgb;
            c = mix(c, outside, s4 * s2 * glass_body.x);
        }
        // The very edge stays clear; the tint fills in towards the middle.
        color = body(c, 1.0 - 0.85 * s4);

        // The light catches the edge facing it and, through the slab, the far one.
        float along = dot(n, LIGHT);
        float lobe = along * along * (along > 0.0 ? 1.0 : 0.7);
        float edge = 1.0 - smoothstep(0.4, 1.7, -d);
        color *= 1.0 - glass_body.y * s4 * (1.0 - lobe);
        vec3 glint = mix(vec3(1.0), color, 0.25);
        color = mix(color, glint, clamp(edge * (0.18 + 0.82 * lobe) * glass_light.x
                                        + s4 * lobe * glass_light.y, 0.0, 1.0));
    }

    vec4 outc = vec4(clamp(color, 0.0, 1.0), 1.0) * clamp(0.5 - d, 0.0, 1.0) * alpha;

    #if defined(DEBUG_FLAGS)
    if (tint == 1.0)
        outc = vec4(0.0, 0.2, 0.0, 0.2) + outc * 0.8;
    #endif

    gl_FragColor = outc;
}
