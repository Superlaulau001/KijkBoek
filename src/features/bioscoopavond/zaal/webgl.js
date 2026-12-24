// Klein gereedschap voor WebGL2: programma's, vormen en plaatjes maken. Weet niets van de zaal.

/** Maakt een programma, en zoekt meteen op welke waarden (uniforms) erin kunnen. */
export function maakProgramma(gl, vertex, fragment) {
  const p = gl.createProgram();
  for (const [soort, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(soort); gl.shaderSource(s, code); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + gl.getProgramInfoLog(p));
  const waarden = []; let plek = 0;
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const { name, type } = gl.getActiveUniform(p, i);
    waarden.push({ naam: name, soort: type, waar: gl.getUniformLocation(p, name), plek: type === gl.SAMPLER_2D ? plek++ : 0 });
  }
  return { p, waarden };
}
/** Zet het programma klaar met deze waarden. leeg = het plaatje voor als er geen is. */
export function zetWaarden(gl, { p, waarden }, w, leeg) {
  gl.useProgram(p);
  for (const { naam, soort, waar, plek } of waarden) {
    const v = w[naam];
    if (soort === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + plek); gl.bindTexture(gl.TEXTURE_2D, v ?? leeg); gl.uniform1i(waar, plek) }
    else if (v === undefined) continue;
    else if (soort === gl.FLOAT) gl.uniform1f(waar, v);
    else if (soort === gl.FLOAT_VEC3) gl.uniform3fv(waar, v);
    else gl.uniform4fv(waar, v);
  }
}

/** Een vorm van driehoeken. maten = hoeveel getallen er per punt zijn, per eigenschap: [3] is een plek, [3, 2] een plek met twee getallen erbij. */
export function maakVorm(gl, punten, maten, hoeken) {
  const v = gl.createVertexArray(), stap = maten.reduce((a, b) => a + b) * 4; let plek = 0;
  gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(punten), gl.STATIC_DRAW);
  maten.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stap, plek); plek += n * 4 });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(hoeken), gl.STATIC_DRAW); gl.bindVertexArray(null);
  return { v, n: hoeken.length, soort: gl.UNSIGNED_SHORT };
}
/** Rechthoeken van vier punten: linksonder, rechtsonder, linksboven, rechtsboven. */
export const vierhoeken = aantal => Array.from({ length: aantal }, (_, i) => [0, 1, 2, 2, 1, 3].map(h => h + i * 4)).flat();
export function tekenVorm(gl, { v, n, soort }) { gl.bindVertexArray(v); gl.drawElements(gl.TRIANGLES, n, soort, 0) }

/** Een plaatje van één doorzichtig puntje. */
export function leegPlaatje(gl) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
/** Zet een bitmap of een canvas in een plaatje. klaar = de kleuren zijn al met de doorzichtigheid vermenigvuldigd (zo komt een bitmap uit core/plaat.js). */
export function vulPlaatje(gl, t, bron, { klaar = false, kleiner = false } = {}) {
  gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !klaar);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bron);
  if (kleiner) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR) }   // steeds kleinere maten erbij
}
