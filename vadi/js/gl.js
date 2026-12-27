/* VADİ — küçük WebGL2 katmanı: program, ağ, doku, hedef. */
(function () {
'use strict';
const V = window.VADI;

V.createGL = function (canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false
  });
  if (!gl) return null;
  const G = { gl, errors: [], globals: {}, programs: [] };
  const extF = gl.getExtension('EXT_color_buffer_float');
  const extH = gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('KHR_parallel_shader_compile');
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  G.hdr = !!(extF || extH);
  G.maxAniso = aniso ? gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
  G.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);

  const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler3D;\nprecision highp sampler2DShadow;\n';

  /* ---------- program ---------- */
  G.program = function (name, vs, fs) {
    const p = gl.createProgram(), bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '');   // yorumlardaki Türkçe harfler derleyiciye gitmesin
    vs = bare(vs); fs = bare(fs);
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, HEAD + src); gl.compileShader(s); gl.attachShader(p, s); return s; };
    const o = { name, p, vs: mk(gl.VERTEX_SHADER, vs), fs: mk(gl.FRAGMENT_SHADER, fs), u: null, ok: null };
    gl.linkProgram(p);
    G.programs.push(o);
    return o;
  };
  function finalize(o) {
    if (o.ok !== null) return o.ok;
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) {
      const log = [gl.getShaderInfoLog(o.vs), gl.getShaderInfoLog(o.fs), gl.getProgramInfoLog(o.p)].filter(Boolean).join('\n');
      if (!gl.isContextLost()) { G.errors.push(o.name + ': ' + log); console.error('[VADİ] ' + o.name + '\n' + log); }
      return (o.ok = false);
    }
    o.u = {}; let unit = 0;
    gl.useProgram(o.p);
    const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(o.p, i), nm = a.name.replace(/\[0\]$/, '');
      const e = { loc: gl.getUniformLocation(o.p, a.name), type: a.type, unit: -1 };
      if (a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_3D || a.type === gl.SAMPLER_2D_SHADOW) { e.unit = unit++; gl.uniform1i(e.loc, e.unit); }
      o.u[nm] = e;
    }
    gl.deleteShader(o.vs); gl.deleteShader(o.fs);
    return (o.ok = true);
  }
  G.finalize = finalize;

  let current = null;
  function setU(o, name, v) {
    const e = o.u[name]; if (!e || v === undefined || v === null) return;
    const l = e.loc;
    switch (e.type) {
      case gl.FLOAT: if (typeof v === 'number') gl.uniform1f(l, v); else gl.uniform1fv(l, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break;
      case gl.INT: case gl.BOOL: gl.uniform1i(l, v); break;
      default:
        if (e.unit >= 0) { gl.activeTexture(gl.TEXTURE0 + e.unit); gl.bindTexture(v.target, v.tex); }
    }
  }
  /* programı seçer; ortak değerleri ve verilen ek değerleri yükler. Derlenmediyse false döner. */
  G.use = function (o, extra) {
    if (!finalize(o)) return false;
    gl.useProgram(o.p); current = o;
    const g = G.globals;
    for (const k in o.u) { if (extra && k in extra) setU(o, k, extra[k]); else if (k in g) setU(o, k, g[k]); }
    return true;
  };
  G.set = (k, v) => setU(current, k, v);

  /* ---------- ağ ----------
     attrs/inst: [konum, boyut, veri, normalize] ; veri türü Float32Array / Uint8Array */
  G.mesh = function (d) {
    const m = { vao: gl.createVertexArray(), count: 0, itype: 0, bufs: {}, mode: d.mode === undefined ? gl.TRIANGLES : d.mode, n: 1 };
    gl.bindVertexArray(m.vao);
    const add = (a, div) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, a[2], a[4] ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      gl.enableVertexAttribArray(a[0]);
      gl.vertexAttribPointer(a[0], a[1], a[2] instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.FLOAT, !!a[3], 0, 0);
      gl.vertexAttribDivisor(a[0], div);
      m.bufs[a[0]] = b;
    };
    d.attrs.forEach(a => add(a, 0));
    if (d.inst) { d.inst.forEach(a => add(a, 1)); m.instanced = true; m.n = d.n || 0; }
    if (d.index) {
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.index, gl.STATIC_DRAW);
      m.itype = d.index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      m.isz = d.index instanceof Uint32Array ? 4 : 2;
      m.count = d.index.length;
    } else m.count = d.count === undefined ? d.attrs[0][2].length / d.attrs[0][1] : d.count;
    gl.bindVertexArray(null);
    return m;
  };
  G.update = function (m, loc, data) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.bufs[loc]);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  };
  G.draw = function (m, start, count) {
    const c = count === undefined ? m.count : count; if (!c) return;
    if (m.instanced && !m.n) return;
    gl.bindVertexArray(m.vao);
    if (m.itype) {
      const off = (start || 0) * m.isz;
      if (m.instanced) gl.drawElementsInstanced(m.mode, c, m.itype, off, m.n); else gl.drawElements(m.mode, c, m.itype, off);
    } else if (m.instanced) gl.drawArraysInstanced(m.mode, start || 0, c, m.n); else gl.drawArrays(m.mode, start || 0, c);
    gl.bindVertexArray(null);
  };
  const emptyVAO = gl.createVertexArray();
  G.tri = function () { gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); };

  /* ---------- doku ---------- */
  G.tex = function (w, h, kind, data, o) {
    o = o || {};
    const t = { tex: gl.createTexture(), target: gl.TEXTURE_2D, w, h };
    gl.activeTexture(gl.TEXTURE0 + 15); gl.bindTexture(gl.TEXTURE_2D, t.tex);
    const F = {
      rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
      hdr: G.hdr ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
      depth: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT]
    }[kind];
    gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, h, 0, F[1], F[2], data || null);
    const flt = kind === 'depth' && !o.compare ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, flt);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : flt);
    const wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    if (o.compare) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    }
    if (o.aniso && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, G.maxAniso));
    return t;
  };
  G.mip = function (t) { gl.activeTexture(gl.TEXTURE0 + 15); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D); };
  G.tex3 = function (n, data) {
    const t = { tex: gl.createTexture(), target: gl.TEXTURE_3D };
    gl.activeTexture(gl.TEXTURE0 + 15); gl.bindTexture(gl.TEXTURE_3D, t.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, n, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);
    return t;
  };

  /* ---------- hedef ---------- */
  G.fbo = function (color, depth) {
    const f = { fb: gl.createFramebuffer(), w: (color || depth).w, h: (color || depth).h };
    gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb);
    if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color.tex, 0);
    else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return f;
  };
  G.msaa = function (w, h, samples) {
    const fmt = G.hdr ? gl.RGBA16F : gl.RGBA8;
    const sup = gl.getInternalformatParameter(gl.RENDERBUFFER, fmt, gl.SAMPLES);
    const s = Math.min(samples, sup && sup.length ? sup[0] : 0);
    if (s < 2) return null;
    const f = { fb: gl.createFramebuffer(), w, h, rb: [] };
    gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb);
    const rb = (ifmt, att) => {
      const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, ifmt, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, att, gl.RENDERBUFFER, r); f.rb.push(r);
    };
    rb(fmt, gl.COLOR_ATTACHMENT0); rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) { G.freeF(f); return null; }
    return f;
  };
  G.freeT = t => t && gl.deleteTexture(t.tex);
  G.freeF = f => { if (!f) return; gl.deleteFramebuffer(f.fb); if (f.rb) f.rb.forEach(r => gl.deleteRenderbuffer(r)); };
  G.bind = function (f, w, h) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.fb : null);
    gl.viewport(0, 0, f ? f.w : w, f ? f.h : h);
  };
  return G;
};
})();
