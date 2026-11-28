import { PHASES, PORTFOLIO_DATA } from '../data/portfolioData.js';
import { getActivePhaseIndex, getSectionVisibility } from '../scroll/choreography.js';
import { getSchematicMarkup } from './schematics.js';

export class HudController {
  constructor(viewport) {
    this.viewport = viewport;
    this.sections = Array.from(document.querySelectorAll('.hud-section'));
    this.navLinks = Array.from(document.querySelectorAll('.nav-anchor'));
    this.gaugePct = document.getElementById('gauge-pct');
    this.gaugeFill = document.getElementById('gauge-fill');
    this.gaugeThumb = document.getElementById('gauge-thumb');
    this.gaugeExplode = document.getElementById('gauge-explode');
    this.gaugePitch = document.getElementById('gauge-pitch');
    this.gaugeTicksEl = document.getElementById('gauge-ticks');

    this.mobileNavBtn = document.getElementById('btn-mobile-nav');
    this.mobilePhaseLabel = document.getElementById('mobile-phase-label');
    this.mobileDrawer = document.getElementById('mobile-nav-drawer');

    this.btnToggleExplode = document.getElementById('btn-toggle-explode');
    this.stateExplodeEl = document.getElementById('state-explode');
    this.btnToggleWireframe = document.getElementById('btn-toggle-wireframe');
    this.stateWireframeEl = document.getElementById('state-wireframe');
    this.btnSyncScroll = document.getElementById('btn-sync-scroll');

    // SVG Leaders
    this.leaderAirframeGroup = document.getElementById('leader-airframe');
    this.leaderAirframeLine = document.getElementById('leader-airframe-line');
    this.leaderAirframeReticle = document.getElementById('leader-airframe-reticle');
    this.panelAirframe = document.getElementById('panel-airframe');

    this.leaderAeroGroup = document.getElementById('leader-aero');
    this.leaderAeroLine = document.getElementById('leader-aero-line');
    this.leaderAeroReticle = document.getElementById('leader-aero-reticle');
    this.panelAero = document.getElementById('panel-aero');

    this.leaderSubsystemsGroup = document.getElementById('leader-subsystems');
    this.calloutLayer = document.getElementById('subsystem-callouts');
    this.mobileSubsystemStrip = document.getElementById('mobile-subsystem-strip');

    this.activeSubsystemId = null;
    this.subsystemPins = [];
    this.subsystemSvgLines = [];
    this.tickButtons = [];

    this._initGaugeTicks();
    this._initMobileNav();
    this._initMediaSlots();
    this._initMissionLogs();
    this._initSubsystemCallouts();
    this._initPortraitSlot();
    this._initResumeModal();
    this._bindInteractions();
  }

  scrollToProgress(targetProgress) {
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    window.scrollTo({
      top: targetProgress * maxScroll,
      behavior: 'smooth'
    });
  }

  _initGaugeTicks() {
    PHASES.forEach((phase, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gauge-tick-btn';
      btn.style.top = `${phase.targetProgress * 100}%`;
      btn.innerHTML = `<span>${phase.code} ${phase.label}</span>`;
      btn.addEventListener('click', () => this.scrollToProgress(phase.targetProgress));
      this.gaugeTicksEl.appendChild(btn);
      this.tickButtons.push({ btn, idx });
    });
  }

  _initMobileNav() {
    PHASES.forEach((phase, idx) => {
      const link = document.createElement('a');
      link.href = `#${phase.id}`;
      link.className = 'nav-anchor';
      link.dataset.phase = String(idx);
      link.textContent = `${phase.code} ${phase.label}`;
      link.addEventListener('click', (e) => {
        e.preventDefault();
        this.mobileDrawer.hidden = true;
        this.mobileNavBtn.setAttribute('aria-expanded', 'false');
        this.scrollToProgress(phase.targetProgress);
      });
      this.mobileDrawer.appendChild(link);
    });
  }

  _initMediaSlots() {
    const containers = document.querySelectorAll('.media-slot[data-slot]');
    containers.forEach((container) => {
      const key = container.dataset.slot;
      const cfg = PORTFOLIO_DATA.mediaSlots[key];
      if (!cfg) return;
      this._renderCollapsibleSlot(container, cfg);
    });
  }

  _renderCollapsibleSlot(container, cfg) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'media-toggle-btn';
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = `
      <span>${cfg.caption}</span>
      <span class="media-toggle-icon">+ PREVIEW</span>
    `;

    const tray = document.createElement('div');
    tray.className = 'media-tray';
    tray.hidden = true;

    if (cfg.src) {
      const img = document.createElement('img');
      img.src = cfg.src;
      img.alt = cfg.caption;
      tray.appendChild(img);
    } else {
      tray.innerHTML = getSchematicMarkup(cfg.schematicType);
    }

    btn.addEventListener('click', () => {
      const expanded = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!expanded));
      tray.hidden = expanded;
      btn.querySelector('.media-toggle-icon').textContent = expanded
        ? '+ PREVIEW'
        : '− HIDE';
    });

    container.appendChild(btn);
    container.appendChild(tray);
  }

  _initMissionLogs() {
    const container = document.getElementById('mission-logs-container');
    PORTFOLIO_DATA.leadership.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'hud-panel mission-log-card';
      card.dataset.interactive = 'true';

      const metricsHtml = item.metrics
        .map((m) => `<span class="metric-tag">${m}</span>`)
        .join('');

      card.innerHTML = `
        <div class="panel-meta">
          <span class="hud-badge hud-badge--cyan">${item.badge}</span>
          <span class="mono-code">MISSION LOG</span>
        </div>
        <h2 class="panel-title">${item.title}</h2>
        <p class="panel-body">${item.description}</p>
        <div class="mission-metrics">${metricsHtml}</div>
        <div class="media-slot" data-slot="${item.slotKey}"></div>
      `;
      container.appendChild(card);

      const slotEl = card.querySelector('.media-slot');
      const slotCfg = PORTFOLIO_DATA.mediaSlots[item.slotKey];
      if (slotEl && slotCfg) {
        this._renderCollapsibleSlot(slotEl, slotCfg);
      }
    });
  }

  _initSubsystemCallouts() {
    PORTFOLIO_DATA.subsystems.forEach((sub) => {
      // Desktop floating 3D-tracked pin
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'subsystem-pin';
      pin.dataset.subsystem = sub.id;
      pin.innerHTML = `
        <div class="pin-head">
          <span class="pin-code">PIN_${sub.pinCode} // ${sub.category}</span>
        </div>
        <div class="pin-name">${sub.name}</div>
        <div class="pin-detail">${sub.detail}</div>
        <div class="pin-sub">${sub.subDetail}</div>
      `;

      const activate = () => {
        this.activeSubsystemId = sub.id;
        this.viewport.setActiveSubsystem(sub.id);
        this._syncSubsystemActiveClasses();
      };
      const deactivate = () => {
        this.activeSubsystemId = null;
        this.viewport.setActiveSubsystem(null);
        this._syncSubsystemActiveClasses();
      };

      pin.addEventListener('mouseenter', activate);
      pin.addEventListener('mouseleave', deactivate);
      pin.addEventListener('focus', activate);
      pin.addEventListener('blur', deactivate);
      pin.addEventListener('click', () => {
        if (this.activeSubsystemId === sub.id) {
          deactivate();
        } else {
          activate();
        }
      });

      this.calloutLayer.appendChild(pin);
      this.subsystemPins.push({ el: pin, sub });

      // Corresponding SVG leader polyline + target circle
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      polyline.setAttribute('class', 'hud-leader-line hud-leader-line--cyan');
      polyline.setAttribute('marker-end', 'url(#dot-cyan)');
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('class', 'hud-target-ring hud-target-ring--cyan');
      circle.setAttribute('r', '7');

      group.appendChild(polyline);
      group.appendChild(circle);
      this.leaderSubsystemsGroup.appendChild(group);
      this.subsystemSvgLines.push({ group, polyline, circle, sub });

      // Compact/mobile strip button
      const mBtn = document.createElement('button');
      mBtn.type = 'button';
      mBtn.className = 'mobile-sub-card';
      mBtn.dataset.subsystem = sub.id;
      mBtn.innerHTML = `
        <div class="pin-code">${sub.category}</div>
        <div class="pin-name">${sub.name}</div>
        <div class="pin-detail">${sub.detail}</div>
      `;
      mBtn.addEventListener('click', () => {
        const next = this.activeSubsystemId === sub.id ? null : sub.id;
        this.activeSubsystemId = next;
        this.viewport.setActiveSubsystem(next);
        this._syncSubsystemActiveClasses();
      });
      this.mobileSubsystemStrip.appendChild(mBtn);
    });
  }

  _syncSubsystemActiveClasses() {
    for (const { el, sub } of this.subsystemPins) {
      el.classList.toggle('is-active', this.activeSubsystemId === sub.id);
    }
    const mobileCards = this.mobileSubsystemStrip.querySelectorAll('.mobile-sub-card');
    mobileCards.forEach((card) => {
      card.classList.toggle('is-active', this.activeSubsystemId === card.dataset.subsystem);
    });
  }

  _initPortraitSlot() {
    const holder = document.getElementById('avatar-placeholder');
    const src = PORTFOLIO_DATA.profile.portraitSrc;
    if (src && holder) {
      holder.innerHTML = `<img src="${src}" alt="Bobby Kumar Portrait" />`;
    }
    const linkedinEl = document.getElementById('link-linkedin');
    if (linkedinEl && PORTFOLIO_DATA.profile.linkedinUrl) {
      linkedinEl.href = PORTFOLIO_DATA.profile.linkedinUrl;
    }
  }

  _initResumeModal() {
    const modal = document.getElementById('resume-modal');
    const body = document.getElementById('resume-sheet-body');
    const openBtn = document.getElementById('btn-open-resume');
    const closeBtn = document.getElementById('btn-close-resume');
    const printBtn = document.getElementById('btn-print-resume');

    body.innerHTML = `
      <div class="cv-block">
        <h3>CANDIDATE TELEMETRY</h3>
        <div class="cv-item">
          <strong>Bobby Kumar</strong> — B.Tech Aerospace Engineering, National Institute of Technology Delhi (NIT Delhi)<br />
          ${PORTFOLIO_DATA.profile.email} | CGPA: 7.36 / 10.0 (till 4th Semester)
        </div>
      </div>
      <div class="cv-block">
        <h3>SUMMARY</h3>
        <p style="margin:0;">NIDAR 2025 IGNITE Prize winner and Aerospace Engineering student at NIT Delhi with a 7.36 CGPA and a strong foundation in UAV development and CAD skills. Demonstrated expertise in high-fidelity CAD modeling, including the successful 50+ part assembly of complex mechanical systems, and custom-engineered drone platforms for disaster management. Currently learning more about GPS-denied drone technologies and its applications.</p>
      </div>
      <div class="cv-block">
        <h3>HONORS &amp; AWARDS</h3>
        <div class="cv-item">
          <strong>IGNITE Prize Winner | NIDAR 2025</strong> — Awarded 1 Lakh INR in a national-level competition for innovative drone development.
        </div>
      </div>
      <div class="cv-block">
        <h3>RESEARCH &amp; PROJECTS</h3>
        <div class="cv-item">
          <strong>Disaster Management Drone Development | NIDAR 2025</strong>
          <ul>
            <li>Engineered custom frames for two distinct drone platforms: a surveillance variant and a logistics variant.</li>
            <li>Optimized structural design for high payload-to-weight ratios to facilitate rapid deployment in disaster zones.</li>
            <li>Integrated specialized hardware for real-time situational awareness and delivery capabilities.</li>
          </ul>
        </div>
        <div class="cv-item">
          <strong>Sports Aerodynamics Analysis | Ongoing</strong>
          <ul>
            <li>Studying airflow around sports balls like golf ball and cricket ball.</li>
            <li>Analyzing effects of spin, size, and surface features (seam on cricket ball, dimples on golf ball) on aerodynamic performance.</li>
          </ul>
        </div>
        <div class="cv-item">
          <strong>Vertical Steam Engine: 2D to 3D CAD Modeling</strong>
          <ul>
            <li>Translated complex 2D technical drawings into a comprehensive 3D digital model in Autodesk Inventor.</li>
            <li>Modeled over 50 individual components and executed full assembly for mechanical clearance, fitment, and functional integrity.</li>
          </ul>
        </div>
      </div>
      <div class="cv-block">
        <h3>TECHNICAL SKILLS</h3>
        <div class="cv-item">
          <strong>CAD/CAM:</strong> Fusion 360, Autodesk Inventor<br />
          <strong>Hardware &amp; Manufacturing:</strong> 3D Printing (FDM), Soldering, Drone/UAV Assembly<br />
          <strong>Programming Languages:</strong> Python, C, C++ (Current focus: GPS-Denied UAV Systems)<br />
          <strong>Analysis &amp; Docs:</strong> LaTeX, Microsoft Excel, Microsoft PowerPoint
        </div>
      </div>
      <div class="cv-block">
        <h3>EDUCATION</h3>
        <div class="cv-item">
          <strong>National Institute of Technology Delhi (NIT Delhi) | 2024 – Present</strong> — B.Tech Aerospace Engineering (CGPA: 7.36 / 10.0)<br />
          <em>Coursework:</em> Fluid Dynamics, Thermodynamics, Aerodynamics, Materials Science, Engineering Graphics, Calculus &amp; Differential Equations.
        </div>
        <div class="cv-item">${PORTFOLIO_DATA.education.schoolsFull.xii}</div>
        <div class="cv-item">${PORTFOLIO_DATA.education.schoolsFull.x}</div>
      </div>
      <div class="cv-block">
        <h3>LEADERSHIP &amp; TEACHING</h3>
        <div class="cv-item">
          <strong>Organised NIRMITI CADathon | October 2026</strong> — SOLIDWORKS-sponsored inter-college CAD speed-modeling competition with 46 participants from DTU, NSUT, GGSIPU, G.L. Bajaj, etc.
        </div>
        <div class="cv-item">
          <strong>Workshop Lead | CAD for Beginners | February 2026</strong> — Conducted hands-on Fusion 360 workshop mentoring 20+ undergrads from design to prototype.
        </div>
      </div>
    `;

    const closeModal = () => {
      modal.hidden = true;
    };

    openBtn.addEventListener('click', () => {
      if (PORTFOLIO_DATA.profile.resumePdfPath) {
        window.open(PORTFOLIO_DATA.profile.resumePdfPath, '_blank', 'noopener,noreferrer');
        return;
      }
      modal.hidden = false;
    });

    closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.hidden) closeModal();
    });
    printBtn.addEventListener('click', () => window.print());
  }

  _bindInteractions() {
    document.getElementById('btn-brand-home').addEventListener('click', () => {
      this.scrollToProgress(0);
    });

    document.getElementById('btn-initiate-flight').addEventListener('click', () => {
      this.scrollToProgress(PHASES[1].targetProgress);
    });

    this.navLinks.forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const idx = Number(link.dataset.phase || 0);
        this.scrollToProgress(PHASES[idx].targetProgress);
      });
    });

    this.mobileNavBtn.addEventListener('click', () => {
      const next = !this.mobileDrawer.hidden;
      this.mobileDrawer.hidden = next;
      this.mobileNavBtn.setAttribute('aria-expanded', String(!next));
    });

    this.btnToggleExplode.addEventListener('click', () => {
      const next = this.viewport.toggleExplode();
      this.btnToggleExplode.setAttribute('aria-pressed', String(next));
      this.btnSyncScroll.hidden = false;
    });

    this.btnSyncScroll.addEventListener('click', () => {
      this.viewport.clearManualExplode();
      this.btnSyncScroll.hidden = true;
    });

    this.btnToggleWireframe.addEventListener('click', () => {
      const next = this.viewport.toggleWireframe();
      this.btnToggleWireframe.setAttribute('aria-pressed', String(next));
      this.stateWireframeEl.textContent = next ? 'WIREFRAME' : 'SHADED';
    });

    // One-click email copy
    const copyBtn = document.getElementById('btn-copy-email');
    const copyLabel = document.getElementById('copy-label');
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(PORTFOLIO_DATA.profile.email);
        copyLabel.textContent = 'COPIED';
      } catch {
        copyLabel.textContent = 'READY';
      }
      setTimeout(() => {
        copyLabel.textContent = 'COPY';
      }, 1800);
    });
  }

  updateFrame({ progress, explodeFactor, manualExplode, droneRot }) {
    // 1. Update section cross-fades & subtle vertical parallax entrance
    const visibilities = [];
    for (let i = 0; i < this.sections.length; i++) {
      const el = this.sections[i];
      const v = getSectionVisibility(progress, i);
      visibilities.push(v);

      el.style.opacity = v.toFixed(3);
      const shiftY = (1 - v) * 18;
      el.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0)`;
      el.classList.toggle('is-visible', v > 0.02);
      el.classList.toggle('is-interactive', v >= 0.5);
    }

    // Clear subsystem highlight once scrolled away from Avionics section
    if (visibilities[4] < 0.05 && this.activeSubsystemId) {
      this.activeSubsystemId = null;
      this.viewport.setActiveSubsystem(null);
      this._syncSubsystemActiveClasses();
    }

    // 2. Update persistent top nav & right-edge vertical altitude gauge
    const phaseIdx = getActivePhaseIndex(progress);
    const activePhase = PHASES[phaseIdx];
    this.mobilePhaseLabel.textContent = `${activePhase.code} ${activePhase.label}`;

    this.navLinks.forEach((link, idx) => {
      link.classList.toggle('is-active', idx === phaseIdx);
    });
    this.mobileDrawer.querySelectorAll('.nav-anchor').forEach((link, idx) => {
      link.classList.toggle('is-active', idx === phaseIdx);
    });
    this.tickButtons.forEach(({ btn, idx }) => {
      btn.classList.toggle('is-active', idx === phaseIdx);
    });

    const pct = Math.round(progress * 100);
    this.gaugePct.textContent = `${String(pct).padStart(2, '0')}%`;
    this.gaugeFill.style.height = `${progress * 100}%`;
    this.gaugeThumb.style.top = `${progress * 100}%`;
    this.gaugeExplode.textContent = `${Math.round(explodeFactor * 100)}%`;

    const pitchDeg = Math.round((droneRot.x * 180) / Math.PI);
    this.gaugePitch.textContent = `${pitchDeg >= 0 ? '+' : ''}${pitchDeg}°`;

    // Sync explode button state text
    const isExp = explodeFactor >= 0.5;
    this.stateExplodeEl.textContent = isExp ? 'EXPLODED' : 'ASSEMBLED';
    this.btnToggleExplode.setAttribute('aria-pressed', String(isExp));
    this.btnSyncScroll.hidden = manualExplode === null;

    // 3. Update Dynamic SVG Leader Lines (Desktop/Wide Viewports)
    this._updateLeaderLines(visibilities);
  }

  _updateLeaderLines(visibilities) {
    const compact = window.innerWidth <= 900;

    // Section 01: Airframe & Payload leader line from right panel to drone
    const vAir = visibilities[1];
    if (vAir > 0.05 && !compact) {
      const panelRect = this.panelAirframe.getBoundingClientRect();
      const target = this.viewport.getAnchorScreenPos('airframeFocus');
      if (target.visible) {
        const startX = panelRect.left;
        const startY = panelRect.top + panelRect.height * 0.42;
        const elbowX = startX - 58;
        this.leaderAirframeLine.setAttribute(
          'points',
          `${startX.toFixed(1)},${startY.toFixed(1)} ${elbowX.toFixed(1)},${startY.toFixed(1)} ${target.x.toFixed(1)},${target.y.toFixed(1)}`
        );
        this.leaderAirframeReticle.setAttribute('cx', target.x.toFixed(1));
        this.leaderAirframeReticle.setAttribute('cy', target.y.toFixed(1));
        this.leaderAirframeGroup.setAttribute('opacity', (vAir * 0.9).toFixed(2));
      } else {
        this.leaderAirframeGroup.setAttribute('opacity', '0');
      }
    } else {
      this.leaderAirframeGroup.setAttribute('opacity', '0');
    }

    // Section 02: Aerodynamics leader line from left panel to zoomed rotor flow
    const vAero = visibilities[2];
    if (vAero > 0.05 && !compact) {
      const panelRect = this.panelAero.getBoundingClientRect();
      const target = this.viewport.getAnchorScreenPos('rotorFocus');
      if (target.visible) {
        const startX = panelRect.right;
        const startY = panelRect.top + panelRect.height * 0.36;
        const elbowX = startX + 52;
        this.leaderAeroLine.setAttribute(
          'points',
          `${startX.toFixed(1)},${startY.toFixed(1)} ${elbowX.toFixed(1)},${startY.toFixed(1)} ${target.x.toFixed(1)},${target.y.toFixed(1)}`
        );
        this.leaderAeroReticle.setAttribute('cx', target.x.toFixed(1));
        this.leaderAeroReticle.setAttribute('cy', target.y.toFixed(1));
        this.leaderAeroGroup.setAttribute('opacity', (vAero * 0.85).toFixed(2));
      } else {
        this.leaderAeroGroup.setAttribute('opacity', '0');
      }
    } else {
      this.leaderAeroGroup.setAttribute('opacity', '0');
    }

    // Section 04: Interactive 3D-Projected Subsystem Callout Pins + SVG Leaders
    const vAvionics = visibilities[4];
    const showPins = vAvionics > 0.06 && !compact;
    this.calloutLayer.style.display = showPins ? 'block' : 'none';
    this.leaderSubsystemsGroup.setAttribute('opacity', showPins ? vAvionics.toFixed(2) : '0');

    if (showPins) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const cardW = 245;
      const cardH = 96;

      // Project each anchor and position card on its dedicated quadrant side
      // with guaranteed minimum vertical spacing so pins never collide.
      const quadrantPlacements = [
        { side: 'left', prefY: h * 0.30 },  // 01 Airframe
        { side: 'left', prefY: h * 0.54 },  // 02 Flight Controller PCB
        { side: 'right', prefY: h * 0.52 }, // 03 Motors & Chassis
        { side: 'right', prefY: h * 0.26 }  // 04 Telemetry Module
      ];

      const computed = this.subsystemPins.map((item, idx) => {
        const anchor = this.viewport.getAnchorScreenPos(item.sub.anchorKey);
        const q = quadrantPlacements[idx];
        const x =
          q.side === 'left'
            ? Math.max(24, Math.min(w * 0.27 - cardW * 0.5, anchor.x - cardW - 72))
            : Math.min(w - cardW - 88, Math.max(w * 0.73 - cardW * 0.5, anchor.x + 72));
        const y = Math.max(
          74,
          Math.min(h - 255 - cardH, anchor.y * 0.45 + q.prefY * 0.55 - cardH * 0.5)
        );
        return { item, idx, anchor, side: q.side, x, y };
      });

      // Enforce vertical separation: pin 0 above pin 1 (left), pin 3 above pin 2 (right)
      const minGap = cardH + 16;
      if (computed[1].y - computed[0].y < minGap) {
        computed[0].y = Math.max(74, computed[1].y - minGap);
      }
      if (computed[2].y - computed[3].y < minGap) {
        computed[3].y = Math.max(74, computed[2].y - minGap);
      }

      computed.forEach(({ item, idx, anchor, side, x, y }) => {
        item.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;

        const svgItem = this.subsystemSvgLines[idx];
        const lineStartX = side === 'left' ? x + cardW : x;
        const lineStartY = y + cardH * 0.48;
        const elbowX = side === 'left' ? lineStartX + 26 : lineStartX - 26;

        svgItem.polyline.setAttribute(
          'points',
          `${lineStartX.toFixed(1)},${lineStartY.toFixed(1)} ${elbowX.toFixed(1)},${lineStartY.toFixed(1)} ${anchor.x.toFixed(1)},${anchor.y.toFixed(1)}`
        );
        svgItem.circle.setAttribute('cx', anchor.x.toFixed(1));
        svgItem.circle.setAttribute('cy', anchor.y.toFixed(1));
      });
    }
  }
}
