// IMMUNE PULSE v4.0 — Unified Dark-Field Fluorescence Microscopy Renderer
// Single source of truth for: Live 60FPS Battlefield + Pre-Stage Briefings + Micro Codex Specimens!
// Every Agent (3), Pathogen (10), and Boss (6) reflects authentic microbiology/immunology morphology.

/**
 * Draw any playable Immune Agent at (0, 0) in local transformed coordinates.
 */
export function drawAgentSpecimen(g, agentId, r, t, opts = {}) {
  const {
    flashHurt = false,
    overdrive = false,
    phagoStacks = 0,
    chompPulse = 0,
    showAura = false,
    dashing = false
  } = opts;

  g.save();
  if (dashing) g.globalAlpha = 0.78;

  if (agentId === 'nkcell') {
    // NK Cell (Natural Killer Shadow Assassin): deep violet-crimson lymphocyte + twin orbiting shadow-blades!
    g.shadowBlur = 18;
    g.shadowColor = flashHurt ? '#ff4769' : '#e879f9';

    // Twin crescent perforin-blade arcs orbiting tightly
    for (let k = 0; k < 2; k++) {
      const a = t * 3.8 + k * Math.PI;
      g.save();
      g.rotate(a);
      g.strokeStyle = k === 0 ? '#f0abfc' : '#67e8f9';
      g.lineWidth = Math.max(2, r * 0.14);
      g.lineCap = 'round';
      g.beginPath();
      g.arc(0, 0, r * 1.28, -0.55, 0.55);
      g.stroke();
      g.restore();
    }

    const bodyGrad = g.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r * 1.15);
    bodyGrad.addColorStop(0, flashHurt ? 'rgba(255, 110, 130, 0.6)' : 'rgba(232, 121, 249, 0.45)');
    bodyGrad.addColorStop(1, 'rgba(88, 28, 135, 0.34)');
    g.fillStyle = bodyGrad;
    g.strokeStyle = flashHurt ? '#ff8da1' : (overdrive ? '#fbbf24' : '#f0abfc');
    g.lineWidth = 2.6;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();

    // Slightly indented kidney-oval NK nucleus
    g.shadowBlur = 0;
    g.fillStyle = '#fae8ff';
    g.beginPath(); g.ellipse(-r * 0.12, 0, r * 0.48, r * 0.54, -0.15, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#701a75';
    g.beginPath(); g.ellipse(-r * 0.14, 0, r * 0.3, r * 0.34, -0.15, 0, Math.PI * 2); g.fill();

    // Bright cyan-magenta azurophilic lytic granules
    const granPos = [[0.52, -0.3], [0.58, 0.08], [0.46, 0.38]];
    for (let i = 0; i < granPos.length; i++) {
      g.fillStyle = i % 2 === 0 ? '#67e8f9' : '#ff4d6d';
      g.beginPath(); g.arc(r * granPos[i][0], r * granPos[i][1], Math.max(2, r * 0.13), 0, Math.PI * 2); g.fill();
    }
    g.restore();
    return;
  }

  if (agentId === 'plasma') {
    // Plasma B-Cell Engineer: oval cell with concentric RER rings + eccentric "clock-face" spoked nucleus!
    g.shadowBlur = 18;
    g.shadowColor = flashHurt ? '#ff4769' : '#2dd4bf';
    const bodyGrad = g.createRadialGradient(-r * 0.25, -r * 0.15, 2, 0, 0, r * 1.25);
    bodyGrad.addColorStop(0, flashHurt ? 'rgba(255, 110, 130, 0.55)' : 'rgba(94, 234, 212, 0.44)');
    bodyGrad.addColorStop(1, 'rgba(13, 148, 136, 0.22)');
    g.fillStyle = bodyGrad;
    g.strokeStyle = flashHurt ? '#ff8da1' : (overdrive ? '#fbbf24' : '#5eead4');
    g.lineWidth = 2.6;
    g.beginPath(); g.ellipse(0, 0, r * 1.08, r * 0.9, 0, 0, Math.PI * 2); g.fill(); g.stroke();

    // Concentric Rough Endoplasmic Reticulum (antibody factory!) arcs
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(153, 246, 228, 0.62)';
    g.lineWidth = Math.max(1.3, r * 0.09);
    for (const scale of [0.48, 0.68]) {
      g.beginPath(); g.arc(-r * 0.12, 0, r * scale, -0.95, 0.95); g.stroke();
    }

    // Authentic eccentric "clock-face" cartwheel chromatin nucleus!
    const nx = -r * 0.32, ny = 0, nr = r * 0.42;
    g.fillStyle = '#0f766e';
    g.strokeStyle = '#ccfbf1';
    g.lineWidth = 1.6;
    g.beginPath(); g.arc(nx, ny, nr, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#f0fdfa';
    for (let s = 0; s < 6; s++) {
      const sa = (s / 6) * Math.PI * 2 + t * 0.3;
      g.beginPath(); g.arc(nx + Math.cos(sa) * nr * 0.62, ny + Math.sin(sa) * nr * 0.62, Math.max(1.2, nr * 0.18), 0, Math.PI * 2); g.fill();
    }
    g.restore();
    return;
  }

  if (agentId === 'macrophage') {
    if (showAura) {
      const auraR = r + 30 + phagoStacks * 2.0;
      const pulse = 0.08 + 0.04 * Math.sin(t * 4.5) + chompPulse * 0.1;
      const grad = g.createRadialGradient(0, 0, r * 0.65, 0, 0, auraR);
      grad.addColorStop(0, `rgba(255, 188, 66, ${pulse * 1.3})`);
      grad.addColorStop(1, 'rgba(255, 140, 28, 0)');
      g.fillStyle = grad;
      g.beginPath(); g.arc(0, 0, auraR, 0, Math.PI * 2); g.fill();

      g.save();
      g.rotate(t * 0.75);
      g.setLineDash([7, 8]);
      g.strokeStyle = `rgba(255, 212, 102, ${0.26 + phagoStacks * 0.025})`;
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(0, 0, auraR, 0, Math.PI * 2); g.stroke();
      g.restore();
    }

    const sc = 1 + chompPulse * 0.18;
    g.scale(sc, sc);
    // Large undulating amoeboid macrophage membrane with pseudopodia
    g.shadowBlur = 18;
    g.shadowColor = flashHurt ? '#ff4769' : '#ff9d2e';
    const bodyGrad = g.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r * 1.25);
    bodyGrad.addColorStop(0, flashHurt ? 'rgba(255, 120, 140, 0.7)' : 'rgba(255, 224, 130, 0.55)');
    bodyGrad.addColorStop(1, flashHurt ? 'rgba(220, 40, 75, 0.3)' : 'rgba(217, 119, 6, 0.24)');
    g.fillStyle = bodyGrad;
    g.strokeStyle = flashHurt ? '#ff8da1' : '#ffd466';
    g.lineWidth = 2.8;
    g.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const lobe = Math.sin(a * 6 + t * 5.2) * (r * 0.16) + Math.cos(a * 3 - t * 3.4) * (r * 0.1);
      const rr = r + lobe;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill(); g.stroke();

    // Authentic bean/kidney-shaped Macrophage nucleus
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255, 245, 204, 0.92)';
    g.beginPath();
    g.ellipse(-r * 0.16, -r * 0.12, r * 0.34, r * 0.24, -0.5, 0, Math.PI * 2);
    g.ellipse(r * 0.14, r * 0.16, r * 0.3, r * 0.22, 0.4, 0, Math.PI * 2);
    g.fill();

    // Glowing amber lysosome vesicles
    const granCount = Math.min(6, 3 + Math.floor(phagoStacks / 3));
    g.fillStyle = '#fb923c';
    for (let k = 0; k < granCount; k++) {
      const ga = t * 1.5 + k * ((Math.PI * 2) / granCount);
      g.beginPath();
      g.arc(Math.cos(ga) * r * 0.58, Math.sin(ga) * r * 0.58, Math.max(2, r * 0.11), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    return;
  }

  if (agentId === 'tcell') {
    // CD8+ Cytotoxic T-Cell: sleek spherical lymphocyte, huge violet nucleus + glowing perforin granules!
    g.shadowBlur = 18;
    g.shadowColor = flashHurt ? '#ff4769' : (overdrive ? '#ffd466' : '#a855f7');
    const rimGrad = g.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r * 1.15);
    rimGrad.addColorStop(0, flashHurt ? 'rgba(255, 110, 130, 0.5)' : 'rgba(196, 150, 255, 0.42)');
    rimGrad.addColorStop(1, 'rgba(91, 33, 182, 0.22)');
    g.fillStyle = rimGrad;
    g.strokeStyle = flashHurt ? '#ff8da1' : (overdrive ? '#ffd466' : '#c084fc');
    g.lineWidth = 2.6;

    // Fine TCR surface receptors around circumference
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + t * 0.6;
      g.beginPath();
      g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      g.lineTo(Math.cos(a) * (r + 3.2), Math.sin(a) * (r + 3.2));
      g.stroke();
    }
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();

    // Large signature round lymphocyte nucleus (~70% of cell)
    g.shadowBlur = 0;
    const nucGrad = g.createRadialGradient(-r * 0.15, -r * 0.15, 1, 0, 0, r * 0.68);
    nucGrad.addColorStop(0, '#f5d0fe');
    nucGrad.addColorStop(0.65, '#9333ea');
    nucGrad.addColorStop(1, '#581c87');
    g.fillStyle = nucGrad;
    g.beginPath(); g.arc(-r * 0.08, 0, r * 0.62, 0, Math.PI * 2); g.fill();

    // Bright cyan perforin/granzyme lytic granules tucked in crescent cytoplasm
    g.fillStyle = '#7dd3fc';
    for (let k = -1; k <= 1; k++) {
      g.beginPath();
      g.arc(r * 0.64, k * r * 0.26, Math.max(1.8, r * 0.12), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    return;
  }

  // Neutrophil: pale cyan membrane + authentic multi-lobed (3-4 lobe) polymorphonuclear nucleus!
  g.shadowBlur = 18;
  g.shadowColor = flashHurt ? '#ff4769' : (overdrive ? '#ffd466' : '#38bdf8');
  const bodyGrad = g.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r * 1.2);
  bodyGrad.addColorStop(0, flashHurt ? 'rgba(255, 110, 130, 0.55)' : 'rgba(165, 243, 252, 0.45)');
  bodyGrad.addColorStop(1, 'rgba(14, 116, 144, 0.2)');
  g.fillStyle = bodyGrad;
  g.strokeStyle = flashHurt ? '#ff8da1' : (overdrive ? '#ffd466' : '#58f0ff');
  g.lineWidth = 2.6;
  g.beginPath();
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const rr = r + Math.sin(a * 5 + t * 5) * (r * 0.09);
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath(); g.fill(); g.stroke();

  // Polymorphonuclear (3 connected lobes via thin chromatin filaments!)
  g.shadowBlur = 0;
  const lobes = [
    { x: -r * 0.34, y: -r * 0.12, lr: r * 0.25 },
    { x: r * 0.02,  y: -r * 0.34, lr: r * 0.23 },
    { x: r * 0.34,  y: r * 0.12,  lr: r * 0.25 },
    { x: -r * 0.12, y: r * 0.32,  lr: r * 0.20 }
  ];
  g.strokeStyle = 'rgba(224, 247, 255, 0.8)';
  g.lineWidth = Math.max(1.5, r * 0.11);
  g.beginPath();
  g.moveTo(lobes[0].x, lobes[0].y);
  for (let i = 1; i < lobes.length; i++) g.lineTo(lobes[i].x, lobes[i].y);
  g.stroke();

  g.fillStyle = '#ecfeff';
  for (const lb of lobes) {
    g.beginPath(); g.arc(lb.x, lb.y, lb.lr, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

/**
 * Draw any of the 10 Pathogens OR 6 Bosses at (0, 0) in local coordinates.
 * Used identically by both the 60FPS live canvas and Codex/Briefing specimen slides!
 */
export function drawPathogenSpecimen(g, type, r, t, opts = {}) {
  const {
    hit = false,
    frozen = false,
    shielded = false,
    enraged = false,
    dashing = false,
    facing = 0,
    buffed = false
  } = opts;

  g.save();
  const baseFill = (c) => (hit ? '#ffffff' : (frozen ? '#7dd3fc' : c));

  // Buffed aura (when enemy steals an organ neutral resource!)
  if (buffed) {
    g.strokeStyle = 'rgba(255, 196, 61, 0.85)';
    g.lineWidth = 2.2;
    g.setLineDash([4, 4]);
    g.beginPath(); g.arc(0, 0, r + 6, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
  }

  // 1. Streptococcus pyogenes — Authentic undulating bead chain of 4 cocci!
  if (type === 'strep') {
    const col = baseFill('#4ade80');
    const beadR = r * 0.48;
    g.rotate(facing);
    g.shadowBlur = 10; g.shadowColor = frozen ? '#38bdf8' : '#22c55e';
    for (let i = -1.5; i <= 1.5; i += 1) {
      const bx = i * beadR * 1.45;
      const by = Math.sin(t * 5 + i * 1.2) * (r * 0.18);
      g.fillStyle = col;
      g.beginPath(); g.arc(bx, by, beadR, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.beginPath(); g.arc(bx - beadR * 0.25, by - beadR * 0.25, beadR * 0.34, 0, Math.PI * 2); g.fill();
    }
  }

  // 2. Influenza A Virus & Boss Omicron — Lipid envelope + mushroom HA/NA spikes + RNA coils!
  else if (type === 'flu' || type === 'boss_omicron') {
    const isBoss = type === 'boss_omicron';
    const col = baseFill(isBoss ? '#ff2a5f' : '#fb567c');
    const spikes = isBoss ? 14 : 9;
    g.shadowBlur = isBoss ? 22 : 10; g.shadowColor = frozen ? '#38bdf8' : '#ff1f52';
    g.strokeStyle = col; g.lineWidth = isBoss ? 3.5 : 2;
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * Math.PI * 2 + t * (isBoss ? 0.45 : 0.7);
      const sx = Math.cos(a) * r * 0.78, sy = Math.sin(a) * r * 0.78;
      const ex = Math.cos(a) * (r + (isBoss ? 11 : 4.5)), ey = Math.sin(a) * (r + (isBoss ? 11 : 4.5));
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
      // Mushroom spike tip (HA glycoprotein head)
      g.fillStyle = hit ? '#ffffff' : (isBoss ? '#fda4af' : '#ff8fa8');
      g.beginPath(); g.arc(ex, ey, isBoss ? 3.6 : 1.9, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = col;
    g.beginPath(); g.arc(0, 0, r * 0.82, 0, Math.PI * 2); g.fill();
    // Dark lipid inner cavity + helical RNA segments
    g.shadowBlur = 0;
    g.fillStyle = '#3b0714';
    g.beginPath(); g.arc(0, 0, r * 0.48, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fda4af'; g.lineWidth = isBoss ? 2.2 : 1.3;
    g.beginPath();
    for (let s = -1; s <= 1; s++) {
      g.moveTo(-r * 0.25, s * r * 0.16);
      g.quadraticCurveTo(0, s * r * 0.16 + Math.sin(t * 4 + s) * 3, r * 0.25, s * r * 0.16);
    }
    g.stroke();
  }

  // 3. MRSA & Boss MRSA — Authentic golden GRAPE-LIKE cluster ("Staphylo") + armored peptidoglycan wall!
  else if (type === 'mrsa' || type === 'boss_mrsa') {
    const isBoss = type === 'boss_mrsa';
    const col = baseFill('#fbbf24');
    g.shadowBlur = isBoss ? 24 : 12; g.shadowColor = '#f59e0b';
    // Thick armored peptidoglycan halo
    g.fillStyle = 'rgba(245, 158, 11, 0.24)';
    g.strokeStyle = hit ? '#ffffff' : '#fde68a';
    g.lineWidth = isBoss ? 3.5 : 2.2;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();

    // Grape bunch of golden cocci inside!
    const cocci = isBoss
      ? [[0,0], [-0.45,-0.22], [0.45,-0.22], [0,-0.48], [-0.42,0.34], [0.42,0.34], [0,0.48]]
      : [[0,0], [-0.4,-0.28], [0.4,-0.28], [-0.36,0.32], [0.36,0.32], [0,0.44]];
    const cr = r * (isBoss ? 0.28 : 0.32);
    for (const [cx, cy] of cocci) {
      g.fillStyle = col;
      g.beginPath(); g.arc(cx * r, cy * r, cr, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255, 251, 235, 0.55)';
      g.beginPath(); g.arc(cx * r - cr * 0.28, cy * r - cr * 0.28, cr * 0.32, 0, Math.PI * 2); g.fill();
    }
  }

  // 4. Pseudomonas aeruginosa (spitter) — Rod-shaped bacillus with waving polar flagella!
  else if (type === 'spitter') {
    const col = baseFill('#84ff4f');
    g.rotate(facing);
    g.shadowBlur = 12; g.shadowColor = '#22c55e';
    // Waving polar flagella tail at rear
    g.strokeStyle = '#bbf7d0'; g.lineWidth = 1.6;
    for (const off of [-3, 3]) {
      g.beginPath();
      g.moveTo(-r * 0.9, off * 0.5);
      g.bezierCurveTo(-r * 1.45, off + Math.sin(t * 10 + off) * 5, -r * 1.85, off - Math.sin(t * 10) * 5, -r * 2.2, off * 0.4);
      g.stroke();
    }
    // Capsule-shaped rod body
    g.fillStyle = col; g.strokeStyle = '#dcfce7'; g.lineWidth = 1.6;
    g.beginPath();
    g.roundRect(-r * 0.95, -r * 0.52, r * 1.9, r * 1.04, r * 0.52);
    g.fill(); g.stroke();
    // Glowing front venom nozzle
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(r * 0.52, 0, r * 0.24, 0, Math.PI * 2); g.fill();
  }

  // 5. Listeria monocytogenes (charger) — Short blunt rod dragging a blazing ACTIN COMET TAIL!
  else if (type === 'charger') {
    const col = baseFill(dashing ? '#ffedd5' : '#fb923c');
    g.rotate(facing);
    g.shadowBlur = dashing ? 22 : 12; g.shadowColor = '#f97316';
    // Actin comet tail filaments trailing behind!
    const tailLen = dashing ? r * 2.8 : r * 1.7;
    const tGrad = g.createLinearGradient(-r * 0.6, 0, -tailLen, 0);
    tGrad.addColorStop(0, 'rgba(255, 212, 102, 0.95)');
    tGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    g.fillStyle = tGrad;
    g.beginPath();
    g.moveTo(-r * 0.4, -r * 0.45);
    g.lineTo(-tailLen, Math.sin(t * 16) * 4);
    g.lineTo(-r * 0.4, r * 0.45);
    g.closePath(); g.fill();

    // Short blunt rod bacterium
    g.fillStyle = col; g.strokeStyle = '#fff7ed'; g.lineWidth = 1.8;
    g.beginPath();
    g.roundRect(-r * 0.8, -r * 0.46, r * 1.65, r * 0.92, r * 0.42);
    g.fill(); g.stroke();
  }

  // 6. Bacillus anthracis Capsule (bomber) — Square-ended bamboo rod inside thick shimmering poly-glutamate capsule!
  else if (type === 'bomber') {
    const col = baseFill('#a3e635');
    g.rotate(facing);
    const pulse = 1 + Math.sin(t * 7) * 0.08;
    g.scale(pulse, pulse);
    g.shadowBlur = 14; g.shadowColor = '#84cc16';
    // Thick translucent protective capsule
    g.fillStyle = 'rgba(163, 230, 53, 0.25)';
    g.strokeStyle = '#d9f99d'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(-r * 1.1, -r * 0.72, r * 2.2, r * 1.44, r * 0.55); g.fill(); g.stroke();
    // Square-ended bamboo rod segments inside
    g.fillStyle = col;
    g.fillRect(-r * 0.72, -r * 0.34, r * 0.64, r * 0.68);
    g.fillRect(r * 0.08, -r * 0.34, r * 0.64, r * 0.68);
    // Glowing toxic core dot
    g.fillStyle = '#1a2e05';
    g.beginPath(); g.arc(0, 0, r * 0.22, 0, Math.PI * 2); g.fill();
  }

  // 7. Biofilm Matrix Colony (healer) — Translucent EPS mucopolysaccharide fortress dome with micro-colonies!
  else if (type === 'healer') {
    const col = baseFill('#38bdf8');
    g.shadowBlur = 14; g.shadowColor = '#0ea5e9';
    // Irregular gel-like polysaccharide matrix dome
    g.fillStyle = 'rgba(56, 189, 248, 0.28)';
    g.strokeStyle = col; g.lineWidth = 2.2;
    g.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const rr = r * (0.95 + Math.sin(a * 4 + t * 3) * 0.1);
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill(); g.stroke();
    // Tiny embedded micro-cocci + glowing healing cross core
    g.shadowBlur = 0;
    g.fillStyle = '#bae6fd';
    for (let k = 0; k < 4; k++) {
      const a = t + k * 1.57;
      g.beginPath(); g.arc(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, r * 0.14, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#ffffff';
    g.fillRect(-r * 0.14, -r * 0.38, r * 0.28, r * 0.76);
    g.fillRect(-r * 0.38, -r * 0.14, r * 0.76, r * 0.28);
  }

  // 8. Toxigenic Endospore (spore) — Oval double-walled refractile endospore with glowing purple toxin core!
  else if (type === 'spore') {
    const col = baseFill('#c084fc');
    g.rotate(t * 0.7);
    g.shadowBlur = 12; g.shadowColor = '#a855f7';
    // Outer exosporium wall
    g.fillStyle = 'rgba(192, 132, 252, 0.24)';
    g.strokeStyle = col; g.lineWidth = 2.2;
    g.beginPath(); g.ellipse(0, 0, r * 1.05, r * 0.76, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    // Refractile cortex ring
    g.strokeStyle = '#f3e8ff'; g.lineWidth = 1.4;
    g.beginPath(); g.ellipse(0, 0, r * 0.72, r * 0.48, 0, 0, Math.PI * 2); g.stroke();
    // Glowing purple toxin nucleus
    g.fillStyle = '#e879f9';
    g.beginPath(); g.ellipse(0, 0, r * 0.4, r * 0.26, 0, 0, Math.PI * 2); g.fill();
  }

  // 9. Mutant Retrovirus (sniper) — Icosahedral capsid + gp120 docking spikes + conical core!
  else if (type === 'sniper') {
    const col = baseFill('#fb7185');
    g.rotate(facing);
    g.shadowBlur = 14; g.shadowColor = '#f43f5e';
    // gp120 spikes
    g.strokeStyle = '#fda4af'; g.lineWidth = 1.6;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      g.beginPath(); g.moveTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
      g.lineTo(Math.cos(a) * (r + 4), Math.sin(a) * (r + 4)); g.stroke();
    }
    // Hexagonal/icosahedral viral shell
    g.fillStyle = 'rgba(244, 63, 94, 0.38)'; g.strokeStyle = col; g.lineWidth = 2.2;
    g.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill(); g.stroke();
    // Iconic HIV/retrovirus conical capsid core pointing forward!
    g.fillStyle = '#ffe4e6';
    g.beginPath();
    g.moveTo(r * 0.58, 0); g.lineTo(-r * 0.42, -r * 0.36); g.lineTo(-r * 0.42, r * 0.36);
    g.closePath(); g.fill();
  }

  // 10. Clonal Tumor Cell (tumor) — Irregular pleomorphic dividing cell with oversized twin mitotic nuclei!
  else if (type === 'tumor') {
    const col = baseFill('#f472b6');
    g.rotate(t * 0.4);
    g.shadowBlur = 14; g.shadowColor = '#db2777';
    // Constricting dividing cell membrane (anaphase/telophase silhouette!)
    g.fillStyle = 'rgba(236, 72, 153, 0.34)'; g.strokeStyle = col; g.lineWidth = 2.2;
    g.beginPath();
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const pinch = 1 + 0.24 * Math.cos(a * 2) + Math.sin(a * 5 + t * 4) * 0.08;
      const px = Math.cos(a) * r * pinch, py = Math.sin(a) * r * (0.85 - 0.14 * Math.cos(a * 2));
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill(); g.stroke();
    // Chaotic oversized twin nuclei
    g.shadowBlur = 0;
    g.fillStyle = '#fbcfe8';
    g.beginPath(); g.arc(-r * 0.38, 0, r * 0.32, 0, Math.PI * 2); g.arc(r * 0.38, 0, r * 0.32, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#831843';
    g.beginPath(); g.arc(-r * 0.38, 0, r * 0.14, 0, Math.PI * 2); g.arc(r * 0.38, 0, r * 0.14, 0, Math.PI * 2); g.fill();
  }

  // BOSS 3: Clostridioides difficile Overlord — Giant flagellated drumstick spore-forming bacillus!
  else if (type === 'boss_cdiff') {
    const col = baseFill('#4ade80');
    g.rotate(facing);
    g.shadowBlur = 24; g.shadowColor = '#16a34a';
    // Surrounding peritrichous flagella
    g.strokeStyle = 'rgba(134, 239, 172, 0.75)'; g.lineWidth = 2;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const sx = Math.cos(a) * r * 0.85, sy = Math.sin(a) * r * 0.65;
      g.beginPath(); g.moveTo(sx, sy);
      g.quadraticCurveTo(sx * 1.4, sy * 1.4 + Math.sin(t * 7 + k) * 9, sx * 1.7, sy * 1.7);
      g.stroke();
    }
    // Thick drumstick toxin rod
    g.fillStyle = 'rgba(34, 197, 94, 0.42)'; g.strokeStyle = col; g.lineWidth = 3.5;
    g.beginPath(); g.ellipse(0, 0, r * 1.12, r * 0.66, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    // Swollen subterminal spore head
    g.fillStyle = '#dcfce7';
    g.beginPath(); g.arc(r * 0.48, 0, r * 0.38, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#14532d';
    g.beginPath(); g.arc(r * 0.48, 0, r * 0.18, 0, Math.PI * 2); g.fill();
  }

  // BOSS 4: Aspergillus Titan — Iconic radiating fungal CONIDIOPHORE (sporing head + branching septate hyphae!)
  else if (type === 'boss_aspergillus') {
    const col = baseFill('#fbbf24');
    g.rotate(t * 0.35);
    g.shadowBlur = 24; g.shadowColor = '#d97706';
    // Radiating spore chains (conidia!) like a real Aspergillus starburst
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      g.strokeStyle = 'rgba(253, 224, 71, 0.7)'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45);
      g.lineTo(Math.cos(a) * (r * 1.15), Math.sin(a) * (r * 1.15)); g.stroke();
      for (let s = 0.78; s <= 1.15; s += 0.18) {
        g.fillStyle = col;
        g.beginPath(); g.arc(Math.cos(a) * r * s, Math.sin(a) * r * s, r * 0.11, 0, Math.PI * 2); g.fill();
      }
    }
    // Central fungal vesicle head
    g.fillStyle = 'rgba(217, 119, 6, 0.6)'; g.strokeStyle = '#fef08a'; g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, r * 0.56, 0, Math.PI * 2); g.fill(); g.stroke();
  }

  // BOSS 5: Meningococcus Rex — Authentic paired COFFEE-BEAN Diplococcus inside electric polysaccharide capsule!
  else if (type === 'boss_meningo') {
    const col = baseFill('#c084fc');
    g.rotate(facing);
    g.shadowBlur = 26; g.shadowColor = '#9333ea';
    // Polysaccharide outer capsule
    g.fillStyle = 'rgba(168, 85, 247, 0.25)'; g.strokeStyle = '#e9d5ff'; g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, r * 1.05, 0, Math.PI * 2); g.fill(); g.stroke();
    // Signature twin kidney/coffee-bean diplococci facing each other!
    g.fillStyle = col; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(-r * 0.34, 0, r * 0.32, r * 0.56, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(r * 0.34, 0, r * 0.32, r * 0.56, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    // Electric neural spark between the pair
    g.strokeStyle = '#7dd3fc'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(0, -r * 0.45); g.lineTo(Math.sin(t * 20) * 5, 0); g.lineTo(0, r * 0.45); g.stroke();
  }

  // BOSS 6: Carcinoma Prime — Pulsing vascularized malignant tumor mothership!
  else {
    const col = baseFill('#f43f5e');
    g.shadowBlur = enraged ? 32 : 24; g.shadowColor = enraged ? '#ffffff' : '#be123c';
    g.fillStyle = enraged ? 'rgba(244, 63, 94, 0.55)' : 'rgba(190, 18, 60, 0.42)';
    g.strokeStyle = enraged ? '#ffe4e6' : col;
    g.lineWidth = 3.8;
    g.beginPath();
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const rr = r * (0.94 + Math.sin(a * 7 + t * (enraged ? 8 : 4)) * 0.12 + Math.cos(a * 4 - t * 3) * 0.08);
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill(); g.stroke();
    // Chaotic multi-nucleated malignant core clusters
    g.shadowBlur = 0;
    const cores = [[-0.32, -0.22, 0.28], [0.34, -0.18, 0.25], [0, 0.32, 0.3], [0, -0.05, 0.22]];
    for (const [cx, cy, cr] of cores) {
      g.fillStyle = enraged ? '#fecdd3' : '#fda4af';
      g.beginPath(); g.arc(cx * r, cy * r, cr * r, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4c0519';
      g.beginPath(); g.arc(cx * r, cy * r, cr * r * 0.46, 0, Math.PI * 2); g.fill();
    }
  }

  // Biofilm protective shield aura
  if (shielded) {
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(125, 211, 252, 0.85)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, r + 5, 0, Math.PI * 2); g.stroke();
  }

  g.restore();
}

/**
 * Draw a deployed Plasma B-Cell Antibody Turret (Summoner Build!).
 */
export function drawTurretSpecimen(g, r, t, lifePct = 1) {
  g.save();
  // Subtle taunt/range indicator ring
  g.strokeStyle = `rgba(94, 234, 212, ${0.18 + Math.sin(t * 4) * 0.06})`;
  g.lineWidth = 1.4;
  g.setLineDash([5, 6]);
  g.beginPath(); g.arc(0, 0, r * 2.1, 0, Math.PI * 2); g.stroke();
  g.setLineDash([]);

  // Remaining lifetime arc
  g.strokeStyle = '#5eead4';
  g.lineWidth = 2.6;
  g.beginPath(); g.arc(0, 0, r + 5, -Math.PI / 2, -Math.PI / 2 + Math.max(0, lifePct) * Math.PI * 2); g.stroke();

  g.fillStyle = 'rgba(13, 148, 136, 0.34)';
  g.strokeStyle = '#99f6e4';
  g.lineWidth = 2;
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();

  // Rotating 3-arm Y-antibody emitter core
  g.rotate(t * 1.8);
  g.strokeStyle = '#f0fdfa';
  g.lineWidth = 2.2;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    g.save(); g.rotate(a);
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(r * 0.65, 0);
    g.moveTo(r * 0.45, 0); g.lineTo(r * 0.85, -r * 0.28);
    g.moveTo(r * 0.45, 0); g.lineTo(r * 0.85, r * 0.28);
    g.stroke();
    g.restore();
  }
  g.restore();
}

/**
 * Draw an Inflamed Tissue Lesion Objective on the 2.2x scrolling map!
 */
export function drawLesionSpecimen(g, r, t, hpPct = 1) {
  g.save();
  const pulse = 1 + Math.sin(t * 3.8) * 0.08;
  const grad = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.65 * pulse);
  grad.addColorStop(0, 'rgba(255, 77, 109, 0.52)');
  grad.addColorStop(0.55, 'rgba(251, 146, 60, 0.22)');
  grad.addColorStop(1, 'rgba(255, 77, 109, 0)');
  g.fillStyle = grad;
  g.beginPath(); g.arc(0, 0, r * 1.65 * pulse, 0, Math.PI * 2); g.fill();

  // Outer inflamed membrane
  g.fillStyle = 'rgba(136, 19, 55, 0.65)';
  g.strokeStyle = '#ff6b81';
  g.lineWidth = 2.6;
  g.beginPath();
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const rr = r * (0.94 + Math.sin(a * 5 + t * 2.5) * 0.09);
    if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath(); g.fill(); g.stroke();

  // Necrotic glowing amber core
  g.fillStyle = '#fbbf24';
  g.beginPath(); g.arc(0, 0, r * 0.36 * pulse, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#450a0a';
  g.beginPath(); g.arc(0, 0, r * 0.16, 0, Math.PI * 2); g.fill();

  // Crisp HP ring
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.lineWidth = 4;
  g.beginPath(); g.arc(0, 0, r + 8, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#fbbf24';
  g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, r + 8, -Math.PI / 2, -Math.PI / 2 + Math.max(0, hpPct) * Math.PI * 2); g.stroke();
  g.restore();
}

/**
 * Render an animated dark-field microscope specimen onto any <canvas>
 * (supports both 52px mini avatars and 220px HD Split-Pane Microscopy Atlas stage!).
 */
export function renderSpecimenSlide(canvasEl, kind, id, timeSec = 0) {
  if (!canvasEl) return;
  const g = canvasEl.getContext('2d');
  const w = canvasEl.width, h = canvasEl.height;
  g.clearRect(0, 0, w, h);

  const isLarge = w >= 140;
  const bg = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.58);
  bg.addColorStop(0, kind === 'boss' ? 'rgba(72, 16, 32, 0.94)' : 'rgba(13, 36, 52, 0.94)');
  bg.addColorStop(0.75, 'rgba(6, 14, 24, 0.98)');
  bg.addColorStop(1, 'rgba(3, 7, 14, 1)');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  // Confocal microscope rings & graduated crosshairs
  g.strokeStyle = 'rgba(82, 229, 255, 0.14)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(w / 2, 6); g.lineTo(w / 2, h - 6);
  g.moveTo(6, h / 2); g.lineTo(w - 6, h / 2);
  g.stroke();

  const outerR = Math.min(w, h) * 0.41;
  g.beginPath(); g.arc(w / 2, h / 2, outerR, 0, Math.PI * 2); g.stroke();
  if (isLarge) {
    g.strokeStyle = 'rgba(82, 229, 255, 0.08)';
    g.beginPath(); g.arc(w / 2, h / 2, outerR * 0.58, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(82, 229, 255, 0.25)';
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const d = (outerR / 4) * i;
      g.beginPath();
      g.moveTo(w / 2 + d, h / 2 - 4); g.lineTo(w / 2 + d, h / 2 + 4);
      g.moveTo(w / 2 - 4, h / 2 + d); g.lineTo(w / 2 + 4, h / 2 + d);
      g.stroke();
    }
  }

  g.save();
  g.translate(w / 2, h / 2);
  const r = Math.min(w, h) * (kind === 'boss' ? 0.28 : 0.26);
  if (kind === 'agent') {
    drawAgentSpecimen(g, id, r, timeSec, { showAura: id === 'macrophage' });
  } else {
    drawPathogenSpecimen(g, id, r, timeSec, { facing: -0.35 });
  }
  g.restore();

  if (isLarge) {
    const vig = g.createRadialGradient(w / 2, h / 2, outerR * 0.8, w / 2, h / 2, w * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2,5,10,0.65)');
    g.fillStyle = vig;
    g.fillRect(0, 0, w, h);
  }
}
