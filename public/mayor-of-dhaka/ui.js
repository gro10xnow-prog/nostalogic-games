    const EventsSys = {
      prevSpeed: 1,

      openModal(title, desc, choices) {
        if (State.speed > 0) this.prevSpeed = State.speed;
        State.speed = 0;
        UI.syncSpeedButtons();
        AudioSys.playEventPop();

        document.getElementById('evt-title').textContent = title;
        document.getElementById('evt-desc').textContent = desc;
        const list = document.getElementById('evt-choices');
        list.innerHTML = '';

        choices.forEach(ch => {
          const btn = document.createElement('button');
          btn.className = 'choice-btn';
          btn.innerHTML = `<div><div class="choice-title">${ch.title}</div><div class="choice-desc">${ch.desc}</div></div><div class="choice-cost">${ch.cost ? `-৳ ${ch.cost.toLocaleString()}` : (ch.grant ? `+৳ ${ch.grant.toLocaleString()}` : 'Free')}</div>`;
          btn.onclick = () => {
            if (ch.cost && State.treasury < ch.cost) {
              UI.showToast('Insufficient treasury for that option!');
              return;
            }
            if (ch.cost) State.treasury -= ch.cost;
            if (ch.grant) State.treasury += ch.grant;
            if (ch.mod) State.activeModifiers.push({ ...ch.mod });
            if (ch.toast) UI.showToast(ch.toast);
            if (ch.confetti) FX.spawnConfetti(45);
            document.getElementById('event-modal').classList.remove('open');
            State.speed = this.prevSpeed || 1;
            UI.syncSpeedButtons();
            Sim.recalculateAll();
            UI.syncHUD();
            UI.renderAlertStack();
          };
          list.appendChild(btn);
        });
        document.getElementById('event-modal').classList.add('open');
      },

      triggerRibbonCutting(label) {
        if (State.ribbonCutDone) return;
        State.ribbonCutDone = true;
        this.openModal(
          `🌉 Civic Ribbon-Cutting: ${label}!`,
          `Citizens across Dhaka North are buzzing about your brand-new ${label}! How would you like to inaugurate it?`,
          [
            { title: '🎉 Rickshaw-Art Grand Opening', desc: '+10 Ward Mood & +10% Commercial Tax for 3 months', cost: 500, confetti: true, mod: { label: '🎉 Grand Opening', kind: 'event', monthsLeft: 3, moodBonus: 10, comTaxMult: 1.1 }, toast: '🎉 Dhaka North celebrates the grand opening!' },
            { title: '✂️ Simple Quiet Opening', desc: '+4 Ward Mood for 2 months', cost: 0, mod: { label: '✂️ New Transit', kind: 'good', monthsLeft: 2, moodBonus: 4 }, toast: 'Transit opened smoothly!' }
          ]
        );
      },

      maybeTrigger() {
        if (State.eventCooldown > 0 || State.population < 120) return;
        const season = Sim.getSeason().key;
        const worstWard = [...State.wardStats].sort((a, b) => a.mood - b.mood)[0]?.name || 'Mirpur';

        if (State.loadShedding && Math.random() < 0.65) {
          State.eventCooldown = 4;
          this.openModal('⚡ "Current Nai!" — Load-Shedding Alert', `Summer AC demand has outstripped your DESCO grid — ${worstWard} and nearby wards are experiencing rolling blackouts!`, [
            { title: '⚡ Rent Emergency Peaking Generator', desc: '+90 MW temporary grid capacity for 2 months', cost: 1400, mod: { label: '⚡ Peaking Gen (+90MW)', kind: 'power', monthsLeft: 2, powerCapBonus: 90 }, toast: 'Emergency generator online!' },
            { title: '💡 City-Wide Energy Saving Drive', desc: '-15% power demand for 2 months', cost: 600, mod: { label: '💡 Energy Saving', kind: 'good', monthsLeft: 2, powerDemandMult: 0.85 }, toast: 'Energy saving campaign launched!' },
            { title: '📋 Publish Load-Shedding Routine', desc: 'Save cash, but -8 Ward Mood for 2 months', cost: 0, mod: { label: '⚡ Blackout Frustration', kind: 'crisis', monthsLeft: 2, moodBonus: -8 } }
          ]);
          return;
        }
        if (State.floodedCount >= 3 && Math.random() < 0.65) {
          State.eventCooldown = 4;
          this.openModal('🌊 "Pani Jome Geche!" — Monsoon Waterlogging', `Heavy downpours have flooded undrained side streets in ${worstWard} and across Dhaka North!`, [
            { title: '🚒 Deploy Mobile Pump Crews', desc: '+8 Ward Mood while pumps clear streets (2 mo)', cost: 1200, mod: { label: '🚒 Mobile Pumps', kind: 'flood', monthsLeft: 2, moodBonus: 8 }, toast: 'Mobile pump crews deployed!' },
            { title: '🧹 Ward Drain Clean-Up Drive', desc: '+12 Ward Mood & +15% Com Tax recovery (3 mo)', cost: 2000, mod: { label: '🧹 Clean Drains', kind: 'good', monthsLeft: 3, moodBonus: 12, comTaxMult: 1.15 }, toast: 'Clean-up drive boosted ward morale!' },
            { title: '☔ Wait for Rain to Pass', desc: 'No cost, but flooded wards lose -9 Mood (2 mo)', cost: 0, mod: { label: '🌊 Waterlogged Mood', kind: 'flood', monthsLeft: 2, moodBonus: -9 } }
          ]);
          return;
        }
        if (State.jammedRoads >= 3 && Math.random() < 0.55) {
          State.eventCooldown = 4;
          this.openModal('🚦 "Rasta Jam!" — Commuter Gridlock', `Intersections around ${worstWard} are backed up with cars, buses, and rickshaws! Commuters are calling City Hall.`, [
            { title: '🦺 Traffic Volunteer Squad', desc: '-22% city-wide traffic load & +4 Mood (2 mo)', cost: 900, mod: { label: '🦺 Traffic Squad', kind: 'good', monthsLeft: 2, trafficMult: 0.78, moodBonus: 4 } },
            { title: '🚲 Emergency Rickshaw & Bus Lanes', desc: '-30% traffic load & +8 Mood (3 mo)', cost: 1600, mod: { label: '🚲 Express Lanes', kind: 'event', monthsLeft: 3, trafficMult: 0.70, moodBonus: 8 } },
            { title: '😅 "Dhaka-e ektu jam thakbei"', desc: 'Free, but commuters grumble (-6 Mood, 2 mo)', cost: 0, mod: { label: '🚦 Commuter Grumble', kind: 'crisis', monthsLeft: 2, moodBonus: -6 } }
          ]);
          return;
        }

        if (season === 'autumn' && State.month === 10 && Math.random() < 0.75) {
          State.eventCooldown = 4;
          this.openModal('🌙 Eid Shopping Rush!', 'Bazaars and plazas are packed with festive shoppers! Commercial taxes are surging +45%, along with traffic (+25%).', [
            { title: '🛍️ Fund Eid Traffic Marshals', desc: '+45% Com Tax & +8 Mood, keeps traffic calm (2 mo)', cost: 1000, confetti: true, mod: { label: '🌙 Eid Rush', kind: 'event', monthsLeft: 2, comTaxMult: 1.45, moodBonus: 8 } },
            { title: '💰 Maximize Pure Tax Boom', desc: '+45% Com Tax, +25% traffic surge (2 mo)', cost: 0, mod: { label: '🌙 Eid Rush (Busy)', kind: 'event', monthsLeft: 2, comTaxMult: 1.45, trafficMult: 1.25 } }
          ]);
        } else if (season === 'monsoon' && State.month === 8 && Math.random() < 0.65) {
          State.eventCooldown = 4;
          this.openModal('🦟 Monsoon Dengue Drive', 'Standing monsoon water means Dhaka North needs a proactive public health push.', [
            { title: '💨 Ward-Wide Fogging & Clean-Up', desc: '+10 Ward Mood for 3 months', cost: 1500, mod: { label: '🦟 Dengue Free Drive', kind: 'good', monthsLeft: 3, moodBonus: 10 } },
            { title: '🏥 Rely on Existing Clinics', desc: 'Free (gentle -4 Mood if flooded)', cost: 0, mod: { label: '🦟 Health Watch', kind: 'flood', monthsLeft: 2, moodBonus: State.floodedCount > 0 ? -4 : 2 } }
          ]);
        } else if (season === 'winter' && State.month === 2 && Math.random() < 0.6) {
          State.eventCooldown = 4;
          this.openModal('🏏 Cricket Final Fever!', 'Bangladesh is in the final! Streets are glowing with joy (+12 Mood), while TVs & lights spike power demand +25%.', [
            { title: '📺 Hatirjheel Big-Screen Watch Party', desc: '+16 Mood, +25% Power Demand (2 mo)', cost: 800, confetti: true, mod: { label: '🏏 Cricket Fever!', kind: 'event', monthsLeft: 2, moodBonus: 16, powerDemandMult: 1.25 } },
            { title: '🏏 Cheer from Home', desc: '+10 Mood, +20% Power Demand (2 mo)', cost: 0, mod: { label: '🏏 Match Day', kind: 'event', monthsLeft: 2, moodBonus: 10, powerDemandMult: 1.2 } }
          ]);
        } else if (season === 'summer' && State.month === 4 && Math.random() < 0.7) {
          State.eventCooldown = 4;
          this.openModal('🎭 Pohela Boishakh Street Fair!', 'Shuvo Noboborsho! Dhaka North wants to celebrate Bengali New Year with vibrant street alpona and music.', [
            { title: '🎨 Sponsor Neon Alpona Parade', desc: '+14 Mood & +20% Commercial Tax (2 mo)', cost: 900, confetti: true, mod: { label: '🎭 Boishakh Parade', kind: 'event', monthsLeft: 2, moodBonus: 14, comTaxMult: 1.2 }, toast: '🎭 Shuvo Noboborsho! Parade fills the streets!' },
            { title: '🍲 Community Panta-Ilish Stall', desc: '+6 Mood & +৳ 600 sponsor grant', cost: 0, grant: 600, confetti: true, mod: { label: '🎭 Boishakh Fair', kind: 'good', monthsLeft: 2, moodBonus: 6 }, toast: '🍲 Citizens love the community fair!' }
          ]);
        } else if (State.population >= 250 && Math.random() < 0.35) {
          State.eventCooldown = 4;
          this.openModal('⚖️ Bazaar Price Watch', `Shoppers in ${worstWard} are asking City Hall to keep daily essentials affordable at local bazaars.`, [
            { title: '🛒 Subsidize Fair-Price Stalls', desc: '+10 Ward Mood for 2 months', cost: 1100, mod: { label: '🛒 Fair-Price Stalls', kind: 'good', monthsLeft: 2, moodBonus: 10 }, toast: '🛒 Fair-price stalls opened across wards!' },
            { title: '📋 Mobile Magistrate Inspection', desc: '+15% Com Tax & +4 Mood (2 mo)', cost: 500, mod: { label: '⚖️ Price Check', kind: 'good', monthsLeft: 2, comTaxMult: 1.15, moodBonus: 4 }, toast: '⚖️ Bazaar prices stabilized!' },
            { title: '💼 Collect Market Stall Fees', desc: '+৳ 400 treasury, -5 Mood (2 mo)', cost: 0, grant: 400, mod: { label: '💼 Market Fees', kind: 'crisis', monthsLeft: 2, moodBonus: -5 } }
          ]);
        }
      }
    };

    /* -------------------------------------------------------------------------
       ELECTION LOOP & TERM PROGRESSION
       ------------------------------------------------------------------------- */
    const ElectionSys = {
      tallyTimer: null,

      getOverallVote() {
        let wSum = 0, pSum = 0;
        for (const w of State.wardStats) {
          const wt = Math.max(10, w.pop);
          wSum += w.vote * wt; pSum += wt;
        }
        return Number((wSum / Math.max(1, pSum)).toFixed(1));
      },

      openPollModal() {
        Sim.recalculateAll();
        const vote = this.getOverallVote();
        const left = Math.max(1, Config.TERM_MONTHS - State.election.termMonth + 1);
        const body = document.getElementById('poll-body');
        const hist = Array.isArray(State.election.history) && State.election.history.length >= 2
          ? State.election.history
          : [Math.max(15, Math.round(vote - 2)), Math.round(vote)];
        const sparkPts = hist.map((val, idx) => {
          const sx = hist.length === 1 ? 10 : 10 + (idx / (hist.length - 1)) * 280;
          const sy = 44 - (Math.max(0, Math.min(100, val)) / 100) * 38;
          return `${sx.toFixed(1)},${sy.toFixed(1)}`;
        }).join(' ');

        let html = `<div style="display:flex;justify-content:space-between;align-items:center;background:rgba(245,197,24,0.14);border:1px solid rgba(245,197,24,0.35);padding:8px 12px;border-radius:12px;">
          <div><strong style="font-family:'Baloo 2',cursive;font-size:15px;color:#F8FAFC;">${State.cityName} • Term ${State.election.termNumber} • ${left}m Left</strong>
          <div style="font-size:11px;color:#CBD5E1;">Need 50.0%+ popular vote to keep the Mayor's Chair.</div></div>
          <div style="font-family:'Baloo 2',cursive;font-size:22px;font-weight:800;color:${vote >= 50 ? 'var(--leaf-green)' : 'var(--rickshaw-pink)'};">${vote}%</div>
        </div>
        <div class="poll-spark-wrap">
          <div class="poll-spark-head"><span>Approval Trend (Term ${State.election.termNumber})</span><span style="color:#F5C518;">50% Win Line</span></div>
          <svg viewBox="0 0 300 50" width="100%" height="50" style="display:block;">
            <line x1="10" y1="25" x2="290" y2="25" stroke="rgba(245,197,24,0.55)" stroke-dasharray="4 4" stroke-width="1.2" />
            <polyline fill="none" stroke="${vote >= 50 ? '#00DF89' : '#E82975'}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${sparkPts}" />
          </svg>
        </div>`;

        State.wardStats.forEach(w => {
          const col = w.vote >= 55 ? 'var(--leaf-green)' : (w.vote >= 45 ? 'var(--marigold)' : 'var(--rickshaw-pink)');
          html += `<div class="ward-bar-row">
            <div class="ward-bar-head"><span>${w.name} (${w.pop} citizens)</span><span>${w.vote}%</span></div>
            <div class="ward-track"><div class="ward-fill" style="width:${w.vote}%;background:${col};"></div></div>
          </div>`;
        });
        const tips = [];
        if (State.loadShedding) tips.push('⚡ Expand Power/Solar to stop blackouts');
        if (State.floodedCount > 0) tips.push('💧 Place Drain Pumps near flooded blocks');
        if (State.jammedRoads > 0) tips.push('🚦 Add Avenues, Flyovers, or MRT-6 to ease jams');
        if (State.taxRate >= 12) tips.push('💰 Lower Tax Rate below 11% to boost voter mood');
        if (!tips.length) tips.push('✅ Voters are happy! Keep expanding services & MRT-6 for a landslide.');
        html += `<div class="poll-tip"><strong>Campaign Advisory:</strong> ${tips.join(' • ')}</div>
        <div style="display:flex;justify-content:flex-end;margin-top:4px;">
          <button class="btn-gold" id="btn-share-poll">📸 Share Report Card (9:16)</button>
        </div>`;
        body.innerHTML = html;
        document.getElementById('btn-share-poll')?.addEventListener('click', () => {
          if (!window.MayorShareCard) return;
          const m = State.election.metrics;
          const tot = Math.max(1, m.totalMonths);
          window.MayorShareCard.download({
            won: vote >= 50,
            vote,
            cityName: State.cityName,
            term: State.election.termNumber,
            population: State.population,
            treasury: State.treasury,
            wards: State.wardStats,
            grades: [
              { lbl: 'Power', ...this.gradeFor((m.powerOk / tot) * 100) },
              { lbl: 'Traffic', ...this.gradeFor(100 - (m.jamMonths / tot) * 85 + (State.mrtActive ? 15 : 0)) },
              { lbl: 'Dry', ...this.gradeFor(100 - (m.floodMonths / tot) * 90) },
              { lbl: 'Civic', ...this.gradeFor(State.happiness) }
            ],
            quote: tips[0]
          });
        });
        document.getElementById('poll-modal').classList.add('open');
      },

      startElectionNight() {
        State.speed = 0;
        UI.syncSpeedButtons();
        Sim.recalculateAll();
        const vote = this.getOverallVote();
        const won = vote >= 50.0;

        document.getElementById('el-title').textContent = `🗳️ Term ${State.election.termNumber} Election Night — ${State.cityName} Votes!`;
        const wardsBox = document.getElementById('el-wards');
        const resBox = document.getElementById('el-result-box');
        const liveBanner = document.getElementById('el-live-vote');
        const skipBtn = document.getElementById('btn-skip-tally');
        skipBtn.style.display = 'inline-block';
        resBox.style.display = 'none';
        wardsBox.innerHTML = '';

        const updateLiveBanner = (reportedCount) => {
          if (!liveBanner) return;
          const slice = State.wardStats.slice(0, reportedCount);
          const wardsWon = slice.filter(w => w.vote >= 50).length;
          let wSum = 0, pSum = 0;
          slice.forEach(w => { const wt = Math.max(10, w.pop); wSum += w.vote * wt; pSum += wt; });
          const running = reportedCount ? (wSum / Math.max(1, pSum)).toFixed(1) : '0.0';
          liveBanner.innerHTML = `<span>Reporting: <strong>${reportedCount} / ${State.wardStats.length}</strong> Wards (${wardsWon} Won)</span><strong>${running}% Vote</strong>`;
        };
        updateLiveBanner(0);

        State.wardStats.forEach((w, idx) => {
          const row = document.createElement('div');
          row.className = 'ward-bar-row';
          row.innerHTML = `<div class="ward-bar-head"><span>${w.name} Ward</span><span id="el-wval-${idx}">Counting...</span></div>
            <div class="ward-track"><div class="ward-fill" id="el-wbar-${idx}" style="width:0%;background:${w.vote >= 50 ? 'var(--leaf-green)' : 'var(--rickshaw-pink)'};"></div></div>`;
          wardsBox.appendChild(row);
        });

        const revealAll = () => {
          clearInterval(this.tallyTimer);
          skipBtn.style.display = 'none';
          State.wardStats.forEach((w, idx) => {
            document.getElementById(`el-wbar-${idx}`).style.width = `${w.vote}%`;
            document.getElementById(`el-wval-${idx}`).textContent = `${w.vote}% ${w.vote >= 50 ? '✓ Won' : '✕ Lost'}`;
          });
          updateLiveBanner(State.wardStats.length);
          this.showVerdict(vote, won);
        };

        skipBtn.onclick = revealAll;
        document.getElementById('election-modal').classList.add('open');

        let step = 0;
        clearInterval(this.tallyTimer);
        this.tallyTimer = setInterval(() => {
          if (step >= State.wardStats.length) { revealAll(); return; }
          const w = State.wardStats[step];
          document.getElementById(`el-wbar-${step}`).style.width = `${w.vote}%`;
          document.getElementById(`el-wval-${step}`).textContent = `${w.vote}% ${w.vote >= 50 ? '✓ Won' : '✕ Lost'}`;
          AudioSys.playBuild(step);
          step++;
          updateLiveBanner(step);
        }, 520);
      },

      gradeFor(score) {
        if (score >= 85) return { g: 'A+', c: '#16A34A' };
        if (score >= 70) return { g: 'A', c: '#2E9E5B' };
        if (score >= 55) return { g: 'B', c: '#D97706' };
        if (score >= 40) return { g: 'C', c: '#EA580C' };
        return { g: 'D', c: '#E82975' };
      },

      showVerdict(vote, won) {
        AudioSys.playElectionFanfare(won);
        if (won) FX.spawnConfetti(85);

        const m = State.election.metrics;
        const tot = Math.max(1, m.totalMonths);
        const gPwr = this.gradeFor((m.powerOk / tot) * 100);
        const gTrf = this.gradeFor(100 - (m.jamMonths / tot) * 85 + (State.mrtActive ? 15 : 0));
        const gFld = this.gradeFor(100 - (m.floodMonths / tot) * 90);
        const gCiv = this.gradeFor(State.happiness);

        const gradeItems = [
          { lbl: 'Power & Water', ...gPwr }, { lbl: 'Traffic & MRT', ...gTrf },
          { lbl: 'Monsoon Dry', ...gFld }, { lbl: 'Civic & Bazaar', ...gCiv }
        ];
        document.getElementById('el-grades').innerHTML = gradeItems.map(x => `<div class="grade-card"><div class="grade-ltr" style="color:${x.c};">${x.g}</div><div class="grade-lbl">${x.lbl}</div></div>`).join('');

        const verdict = document.getElementById('el-verdict');
        const sub = document.getElementById('el-sub');
        const quote = document.getElementById('el-quote');
        const actions = document.getElementById('el-actions');

        const sharePayload = {
          won, vote, cityName: State.cityName, term: State.election.termNumber,
          population: State.population, treasury: State.treasury,
          grades: gradeItems, wards: State.wardStats
        };

        if (won) {
          const grant = 15000 + State.election.termNumber * 5000 + (vote >= 70 ? 5000 : 0);
          State.election.electionsWon++;
          State.election.dhakaSouthUnlocked = true;
          verdict.textContent = `🏆 RE-ELECTED! (${vote}% Popular Vote)`;
          verdict.style.color = 'var(--leaf-green)';
          sub.textContent = `Term ${State.election.termNumber} • ${State.population.toLocaleString()} Citizens • +৳ ${grant.toLocaleString()} Grant • Dhaka South Unlocked!`;
          quote.textContent = State.mrtActive
            ? `"Metro-6 ar dry rasta diye ${State.cityName} bodle diyechen, Mayor—abar vote dilam!"`
            : (vote >= 70 ? '"Darun kaj, Mayor! Dry rasta ar glowing skyline—abar vote dilam!"' : '"Bhalo kaj hoyeche, Mayor—keep fixing traffic and power!"');
          sharePayload.quote = quote.textContent;
          PlatformSys.checkMilestone('FIRST_ELECTION_WON');
          if (typeof window.NostalogicBridge.claimReward === 'function') {
            window.NostalogicBridge.claimReward('mayor-of-dhaka', 75, 'mayor_el_t' + State.election.termNumber, null, { voteShare: vote, population: State.population });
          }
          actions.innerHTML = `<button class="btn-primary" id="btn-next-term">🏛️ Begin Term ${State.election.termNumber + 1} (+৳ ${grant.toLocaleString()})</button>
            <button class="btn-gold" id="btn-share-election">📸 Share Card (9:16)</button>`;
          document.getElementById('btn-next-term').onclick = () => {
            State.treasury += grant;
            State.election.termNumber++;
            State.election.termMonth = 1;
            State.election.history = [];
            State.election.metrics = { powerOk: 0, floodMonths: 0, jamMonths: 0, totalMonths: 0 };
            document.getElementById('election-modal').classList.remove('open');
            State.speed = 1; UI.syncSpeedButtons(); UI.syncHUD();
            PlatformSys.autoSave(true);
          };
        } else {
          State.election.electionsLost++;
          verdict.textContent = `📉 LOST THE CHAIR (${vote}% Vote)`;
          verdict.style.color = 'var(--rickshaw-pink)';
          sub.textContent = `You keep the ${State.cityName} city you built! Fix key issues and run a comeback campaign.`;
          quote.textContent = '"Current, pani ar rasta jam thik koren, Mayor—we believe you can turn it around!"';
          sharePayload.quote = quote.textContent;
          actions.innerHTML = `<button class="btn-primary" id="btn-comeback">🔄 Run Again (Keep My City)</button>
            <button class="btn-gold" id="btn-share-election">📸 Share Card (9:16)</button>
            <button class="btn-sec" id="btn-fresh-el">🆕 Start Fresh City</button>`;
          document.getElementById('btn-comeback').onclick = () => {
            if (State.treasury < 12000) State.treasury = 12000;
            State.election.termMonth = 1;
            State.election.history = [];
            State.election.metrics = { powerOk: 0, floodMonths: 0, jamMonths: 0, totalMonths: 0 };
            document.getElementById('election-modal').classList.remove('open');
            State.speed = 1; UI.syncSpeedButtons(); UI.syncHUD();
            UI.showToast(`🔄 Comeback term started! Win back ${State.cityName}!`);
            PlatformSys.autoSave(true);
          };
          document.getElementById('btn-fresh-el').onclick = () => {
            document.getElementById('election-modal').classList.remove('open');
            PlatformSys.resetCityOnly();
          };
        }
        document.getElementById('btn-share-election')?.addEventListener('click', () => {
          if (window.MayorShareCard) window.MayorShareCard.download(sharePayload);
        });

        document.getElementById('el-result-box').style.display = 'flex';
        window.NostalogicBridge.emit('ELECTION_COMPLETED', { won, term: State.election.termNumber, voteShare: vote, population: State.population });
      }
    };

    /* -------------------------------------------------------------------------
       PLATFORM INTEGRATION, SAVE MANAGER, WALLET & ROSTER
       ------------------------------------------------------------------------- */
    const PlatformSys = {
      init() {
        const saved = this.peekSaved();
        if (saved) {
          document.getElementById('btn-start-game').textContent = `🏛️ Resume Dhaka North (T${saved.election?.termNumber || 1} • ${(saved.population || 0).toLocaleString()} Citizens)`;
          document.getElementById('btn-new-city').style.display = 'inline-block';
        }
        document.getElementById('btn-new-city').onclick = () => {
          if (confirm('Start a brand-new Dhaka North city? Your Won credits and unlocked cosmetics stay safe!')) {
            this.resetCityOnly();
            State.started = true;
            document.getElementById('title-overlay').classList.add('hidden');
            AudioSys.unlock();
            LaunchQA.maybeStartOnboarding(false);
          }
        };
        document.getElementById('btn-title-roster').onclick = () => this.openRosterModal();
        document.getElementById('btn-cities').onclick = () => this.openRosterModal();
        document.getElementById('btn-wallet').onclick = () => this.openWalletModal();
        document.getElementById('btn-save-mgr').onclick = () => this.openSaveModal();
        document.getElementById('btn-cancel-landmark').onclick = () => this.cancelLandmarkPlacement();

        document.getElementById('btn-save-now').onclick = () => { this.autoSave(true); document.getElementById('save-json-area').value = this.serialize(); };
        document.getElementById('btn-copy-json').onclick = () => {
          const txt = this.serialize();
          document.getElementById('save-json-area').value = txt;
          navigator.clipboard?.writeText(txt).then(() => UI.showToast('📋 Save JSON copied!')).catch(() => UI.showToast('Select & copy JSON from the box.'));
        };
        document.getElementById('btn-dl-json').onclick = () => {
          const blob = new Blob([this.serialize()], { type: 'application/json' });
          const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mayor-of-dhaka-save.json'; a.click();
        };
        document.getElementById('btn-import-json').onclick = () => {
          const raw = document.getElementById('save-json-area').value.trim();
          if (this.deserialize(raw)) { this.autoSave(true); this.closeModals(); UI.showToast('✅ City save imported!'); }
          else UI.showToast('⚠️ Invalid Save JSON format.');
        };
        document.getElementById('btn-reset-city').onclick = () => {
          if (confirm('Reset Dhaka North layout? Your Won credits & cosmetics remain safe.')) {
            this.resetCityOnly(); this.closeModals(); UI.showToast('🆕 Dhaka North reset!');
          }
        };
      },

      peekSaved() {
        try {
          const raw = localStorage.getItem(Config.SAVE_KEY);
          return raw ? JSON.parse(raw) : null;
        } catch (e) { return null; }
      },

      serialize() {
        const compactGrid = State.grid.map(row => row.map(t => [t.type, t.level]));
        return JSON.stringify({
          version: '1.0.0', cityId: State.cityId, cityName: State.cityName,
          treasury: Math.round(State.treasury), taxRate: State.taxRate,
          population: State.population, month: State.month, year: State.year,
          ribbonCutDone: State.ribbonCutDone,
          election: State.election,
          audio: State.audio,
          platform: {
            walletWon: State.platform.walletWon,
            milestones: State.platform.milestones,
            ownedCosmetics: State.platform.ownedCosmetics,
            townHallSkin: State.platform.townHallSkin,
            landmarks: State.platform.landmarks
          },
          grid: compactGrid
        });
      },

      deserialize(jsonStr) {
        try {
          const d = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
          if (!d || !Array.isArray(d.grid) || d.grid.length !== Config.GRID_SIZE) return false;
          State.cityId = d.cityId === 'dhaka-south' ? 'dhaka-south' : 'dhaka-north';
          State.cityName = (CITIES[State.cityId] || CITIES['dhaka-north']).name;
          State.treasury = Number(d.treasury ?? 50000);
          State.taxRate = Number(d.taxRate ?? 9);
          State.month = Number(d.month ?? 1);
          State.year = Number(d.year ?? 1);
          State.ribbonCutDone = !!d.ribbonCutDone;
          if (d.election) State.election = { ...State.election, ...d.election };
          if (d.audio) State.audio = { ...State.audio, ...d.audio };
          if (d.platform) {
            State.platform.walletWon = Number(d.platform.walletWon ?? 100);
            State.platform.milestones = d.platform.milestones || {};
            State.platform.ownedCosmetics = d.platform.ownedCosmetics || {};
            State.platform.townHallSkin = d.platform.townHallSkin || 'default';
            State.platform.landmarks = Array.isArray(d.platform.landmarks) ? d.platform.landmarks : [];
          }
          for (let y = 0; y < Config.GRID_SIZE; y++) {
            for (let x = 0; x < Config.GRID_SIZE; x++) {
              const cell = d.grid[y][x];
              State.grid[y][x].type = cell[0];
              State.grid[y][x].level = cell[1] || 0;
              State.grid[y][x].ward = Iso.wardFor(x, y);
            }
          }
          TrafficSim.rebuildMrtPath();
          Sim.recalculateAll();
          TrafficSim.syncCount();
          UI.syncHUD();
          UI.syncAudioControls();
          return true;
        } catch (e) { return false; }
      },

      resumeSavedCity() {
        try {
          const raw = localStorage.getItem(Config.SAVE_KEY);
          if (raw && this.deserialize(raw)) return true;
        } catch (e) {}
        return false;
      },

      autoSave(flash = false) {
        try {
          localStorage.setItem(Config.SAVE_KEY, this.serialize());
          window.NostalogicBridge.emit('SAVE_UPDATED', { city: State.cityName, population: State.population });
          if (flash) {
            const el = document.getElementById('save-flash');
            el.classList.add('show');
            setTimeout(() => el.classList.remove('show'), 1500);
          }
        } catch (e) {}
      },

      resetCityOnly() {
        const keepPlatform = { ...State.platform, landmarks: [], placingLandmark: null };
        MapGen.createFresh();
        State.treasury = 50000; State.taxRate = 9; State.month = 1; State.year = 1;
        State.activeModifiers = []; State.ribbonCutDone = false; State.monsoonHadFlood = false;
        State.election = { termNumber: 1, termMonth: 1, electionsWon: 0, electionsLost: 0, dhakaSouthUnlocked: State.election.dhakaSouthUnlocked, history: [], metrics: { powerOk: 0, floodMonths: 0, jamMonths: 0, totalMonths: 0 } };
        State.platform = keepPlatform;
        TrafficSim.init();
        Sim.recalculateAll();
        TrafficSim.syncCount();
        UI.syncHUD();
        this.autoSave(false);
      },

      checkMilestone(id) {
        if (State.platform.milestones[id]) return;
        const ms = MILESTONES.find(m => m.id === id);
        if (!ms) return;
        State.platform.milestones[id] = true;
        State.platform.walletWon += ms.reward;
        FX.spawnConfetti(60);
        AudioSys.playMilestone();
        UI.showToast(`🏆 Milestone: ${ms.title} (+${ms.reward} Won)!`);
        UI.syncHUD();
        const payload = { id: ms.id, title: ms.title, rewardWon: ms.reward, balance: State.platform.walletWon };
        milestoneListeners.forEach(cb => { try { cb(payload); } catch (e) {} });
        window.NostalogicBridge.emit('MILESTONE_UNLOCKED', payload);
        window.NostalogicBridge.emit('WALLET_CHANGED', { balance: State.platform.walletWon, delta: ms.reward, reason: id });
        if (typeof window.NostalogicBridge.claimReward === 'function') {
          window.NostalogicBridge.claimReward('mayor-of-dhaka', ms.reward, 'mayor_ms_' + ms.id, null, payload);
        }
        this.autoSave(false);
      },

      openWalletModal() {
        this.renderWalletModal();
        document.getElementById('wallet-modal').classList.add('open');
      },

      renderWalletModal() {
        document.getElementById('shop-won-bal').textContent = State.platform.walletWon;
        const grid = document.getElementById('shop-grid');
        grid.innerHTML = '';
        COSMETICS.forEach(item => {
          const owned = !!State.platform.ownedCosmetics[item.id];
          const div = document.createElement('div');
          div.className = 'shop-item';
          let btnHtml = '';
          if (!owned) btnHtml = `<button class="btn-gold" data-buy="${item.id}">Buy • ${item.cost} Won</button>`;
          else if (item.type === 'skin') {
            const equipped = State.platform.townHallSkin === item.id;
            btnHtml = `<button class="btn-primary" data-equip="${item.id}">${equipped ? '✓ Equipped (Toggle)' : 'Equip Skin'}</button>`;
          } else {
            btnHtml = `<button class="btn-primary" data-place="${item.id}">📍 Place on Map</button>`;
          }
          div.innerHTML = `<div><h4>${item.name}</h4><p>${item.desc}</p></div>${btnHtml}`;
          grid.appendChild(div);
        });

        grid.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
          const item = COSMETICS.find(c => c.id === b.dataset.buy);
          if (State.platform.walletWon < item.cost) { UI.showToast('Not enough Won credits yet—complete milestones!'); return; }
          State.platform.walletWon -= item.cost;
          State.platform.ownedCosmetics[item.id] = true;
          if (item.type === 'skin') State.platform.townHallSkin = item.id;
          FX.spawnConfetti(45);
          AudioSys.playTaxChime(true);
          UI.syncHUD();
          this.renderWalletModal();
          this.autoSave(false);
          window.NostalogicBridge.emit('COSMETIC_PURCHASED', { id: item.id, name: item.name, costWon: item.cost, balance: State.platform.walletWon });
          window.NostalogicBridge.emit('WALLET_CHANGED', { balance: State.platform.walletWon, delta: -item.cost, reason: item.id });
          UI.showToast(`🎨 Unlocked ${item.name}!`);
        });
        grid.querySelectorAll('[data-equip]').forEach(b => b.onclick = () => {
          State.platform.townHallSkin = State.platform.townHallSkin === b.dataset.equip ? 'default' : b.dataset.equip;
          this.renderWalletModal(); this.autoSave(false);
        });
        grid.querySelectorAll('[data-place]').forEach(b => b.onclick = () => {
          this.closeModals();
          State.platform.placingLandmark = b.dataset.place;
          const item = COSMETICS.find(c => c.id === b.dataset.place);
          document.getElementById('landmark-bar-text').textContent = `Tap any open Grass tile to place ${item.name}`;
          document.getElementById('landmark-bar').classList.add('open');
        });

        document.getElementById('milestone-list').innerHTML = MILESTONES.map(ms => {
          const done = !!State.platform.milestones[ms.id];
          return `<div class="milestone-row ${done ? 'done' : ''}">
            <div><strong>${ms.title}</strong> — <span style="color:#CBD5E1;">${ms.desc}</span></div>
            <strong style="font-family:'Baloo 2',cursive;color:${done ? 'var(--leaf-green)' : '#F5C518'};">${done ? '✓ Claimed' : `+${ms.reward} Won`}</strong>
          </div>`;
        }).join('');
      },

      cancelLandmarkPlacement() {
        State.platform.placingLandmark = null;
        document.getElementById('landmark-bar').classList.remove('open');
      },

      switchCity(cityId) {
        if (cityId === 'dhaka-south' && !State.election.dhakaSouthUnlocked) {
          UI.showToast('🔒 Win Term 1 in Dhaka North first to unlock Dhaka South!');
          return;
        }
        State.cityId = cityId === 'dhaka-south' ? 'dhaka-south' : 'dhaka-north';
        State.cityName = (CITIES[State.cityId] || CITIES['dhaka-north']).name;
        this.resetCityOnly();
        if (typeof Renderer !== 'undefined' && Renderer.seedBoats) Renderer.seedBoats();
        State.started = true;
        document.getElementById('title-overlay').classList.add('hidden');
        this.closeModals();
        AudioSys.unlock();
        UI.showToast(`🏛️ Welcome to ${State.cityName}!`);
        this.autoSave(true);
      },

      openRosterModal() {
        const dsUnlocked = State.election.dhakaSouthUnlocked;
        const isSouth = State.cityId === 'dhaka-south';
        document.getElementById('roster-body').innerHTML = `
          <div class="roster-launch">
            <div class="roster-card ${!isSouth ? 'active-city' : ''}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-family:'Baloo 2',cursive;font-size:15px;">🏛️ Dhaka North</strong>
                <span class="chip ok">${!isSouth ? 'Active City' : 'Playable Now'}</span>
              </div>
              <div style="font-size:11.5px;color:#CBD5E1;">${CITIES['dhaka-north'].subtitle}</div>
              ${!isSouth
                ? `<div style="font-family:'Baloo 2',cursive;font-size:11.5px;color:var(--leaf-green);">Live: Term ${State.election.termNumber} • ${State.population.toLocaleString()} Citizens • ${State.election.electionsWon} Wins</div>`
                : `<button class="btn-sec" id="btn-play-dhaka-north" style="margin-top:4px;padding:4px 10px;font-size:11.5px;">🏛️ Switch to Dhaka North</button>`}
            </div>
            <div class="roster-card ${isSouth ? 'active-city' : ''}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-family:'Baloo 2',cursive;font-size:15px;">🌉 Dhaka South</strong>
                <span class="chip ${dsUnlocked ? 'ok' : 'warn'}">${isSouth ? 'Active City' : (dsUnlocked ? '🏆 Unlocked (Stage 2)' : '🔒 Win 1 Election')}</span>
              </div>
              <div style="font-size:11.5px;color:#CBD5E1;">${CITIES['dhaka-south'].subtitle}</div>
              ${isSouth
                ? `<div style="font-family:'Baloo 2',cursive;font-size:11.5px;color:var(--leaf-green);">Live: Term ${State.election.termNumber} • ${State.population.toLocaleString()} Citizens • Buriganga Riverfront</div>`
                : (dsUnlocked
                  ? `<button class="btn-primary" id="btn-play-dhaka-south" style="margin-top:4px;padding:4px 10px;font-size:11.5px;">🌉 Play Dhaka South</button>`
                  : `<div style="font-size:11px;color:#9FB0C3;">Win Term 1 in Dhaka North to unlock.</div>`)}
            </div>
          </div>
          <div style="font-family:'Baloo 2',cursive;font-weight:800;font-size:13px;margin-top:4px;color:#F5C518;">The Other Eleven City Corporations (Stage 3 Progression)</div>
          <div class="roster-grid-11">
            ${OTHER_11_CITIES.map(c => `<div class="mini-city"><strong>🔒 ${c.name}</strong><span style="color:#9FB0C3;">${c.tag}</span></div>`).join('')}
          </div>`;
        document.getElementById('btn-play-dhaka-north')?.addEventListener('click', () => this.switchCity('dhaka-north'));
        document.getElementById('btn-play-dhaka-south')?.addEventListener('click', () => this.switchCity('dhaka-south'));
        document.getElementById('roster-modal').classList.add('open');
      },

      openSaveModal() {
        document.getElementById('save-json-area').value = this.serialize();
        document.getElementById('save-modal').classList.add('open');
      },

      closeModals() {
        document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('open'));
      }
    };

    /* -------------------------------------------------------------------------
       ONBOARDING, SHORTCUTS & HOST BRIDGE LISTENERS
       ------------------------------------------------------------------------- */
    const LaunchQA = {
      active: false,
      baseline: { roads: 0, zones: 0, services: 0 },
      steps: { road: false, zone: false, service: false },
      timer: null,

      init() {
        document.getElementById('btn-skip-onboarding').onclick = () => this.dismiss(false);
        window.addEventListener('keydown', e => {
          const tag = e.target?.tagName?.toLowerCase();
          if (tag === 'input' || tag === 'textarea' || !State.started) return;
          if (e.key === 'Escape') {
            PlatformSys.closeModals(); PlatformSys.cancelLandmarkPlacement();
            document.getElementById('audio-popover').classList.remove('open');
          } else if (e.code === 'Space') {
            e.preventDefault();
            State.speed = State.speed === 0 ? 1 : 0; UI.syncSpeedButtons();
          } else if (e.key.toLowerCase() === 'w') document.getElementById('btn-wards').click();
          else if (e.key.toLowerCase() === 't') document.getElementById('btn-traffic').click();
          else if (['1','2','3','4','5'].includes(e.key)) {
            document.querySelectorAll('#build-dock .dock-btn')[Number(e.key) - 1]?.click();
          }
        });
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) AudioSys.suspend();
          else AudioSys.resume();
        });
        window.addEventListener('message', ev => {
          const msg = ev?.data;
          if (!msg || typeof msg !== 'object' || !msg.type) return;
          if (msg.type === 'HOST_SET_WALLET' && msg.payload) window.NostalogicBridge.setWalletBalance(msg.payload.balance);
          else if (msg.type === 'HOST_LOAD_SAVE' && msg.payload?.saveJson) { if (window.NostalogicBridge.loadSaveData(msg.payload.saveJson)) PlatformSys.autoSave(false); }
          else if (msg.type === 'HOST_PAUSE') window.NostalogicBridge.pause();
          else if (msg.type === 'HOST_RESUME') window.NostalogicBridge.resume();
          else if (msg.type === 'HOST_REQUEST_SUMMARY') window.NostalogicBridge.emit('STATE_SUMMARY', window.NostalogicBridge.getGameStateSummary());
        });
      },

      countProgress() {
        let roads = 0, zones = 0, services = 0;
        for (let y = 0; y < Config.GRID_SIZE; y++)
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            const tp = State.grid[y][x].type;
            if (ROAD_TYPES.has(tp)) roads++;
            else if (ZONE_TYPES.has(tp)) zones++;
            else if (tp >= TILE.POWER) services++;
          }
        return { roads, zones, services };
      },

      maybeStartOnboarding(resumed) {
        if (resumed) return;
        try { if (localStorage.getItem(Config.OB_KEY) === '1') return; } catch (e) {}
        this.baseline = this.countProgress();
        this.steps = { road: false, zone: false, service: false };
        this.active = true;
        this.render();
        document.getElementById('onboarding-card').classList.add('open');
        clearInterval(this.timer);
        this.timer = setInterval(() => this.check(), 450);
      },

      check() {
        if (!this.active || !State.started) return;
        const c = this.countProgress();
        let ch = false;
        if (!this.steps.road && c.roads > this.baseline.roads) { this.steps.road = true; ch = true; AudioSys.playTaxChime(true); }
        if (!this.steps.zone && c.zones > this.baseline.zones) { this.steps.zone = true; ch = true; AudioSys.playTaxChime(true); }
        if (!this.steps.service && c.services > this.baseline.services) { this.steps.service = true; ch = true; AudioSys.playTaxChime(true); }
        if (ch) {
          this.render();
          if (this.steps.road && this.steps.zone && this.steps.service) this.dismiss(true);
        }
      },

      render() {
        [['ob-step-1', this.steps.road, '1'], ['ob-step-2', this.steps.zone, '2'], ['ob-step-3', this.steps.service, '3']].forEach(([id, ok, num]) => {
          const el = document.getElementById(id);
          el.classList.toggle('done', ok);
          el.querySelector('.ob-check').textContent = ok ? '✓' : num;
        });
      },

      dismiss(completed) {
        this.active = false;
        clearInterval(this.timer);
        document.getElementById('onboarding-card').classList.remove('open');
        try { localStorage.setItem(Config.OB_KEY, '1'); } catch (e) {}
        if (completed) {
          State.treasury += 2500;
          FX.spawnConfetti(65);
          AudioSys.playElectionFanfare(true);
          UI.syncHUD();
          UI.showToast('🎉 Great start, Mayor! +৳ 2,500 Starter Civic Bonus awarded!');
          PlatformSys.autoSave(false);
        }
      }
    };

    const Input = {
      dragging: false, panning: false, pinching: false, lastX: 0, lastY: 0, pinchDist: 0,

      init() {
        const c = Renderer.canvas;

        const getXY = e => {
          const r = c.getBoundingClientRect();
          return { x: e.clientX - r.left, y: e.clientY - r.top };
        };

        c.addEventListener('contextmenu', e => e.preventDefault());

        c.addEventListener('pointerdown', e => {
          if (this.pinching) return;
          AudioSys.unlock();
          const pt = getXY(e);
          this.lastX = pt.x; this.lastY = pt.y;
          const w = Iso.screenToWorld(pt.x, pt.y);
          const g = Iso.worldToGrid(w.x, w.y);
          State.hoverTile = g;

          if (e.button === 2 || (State.activeCat === 'inspect' && !State.platform.placingLandmark)) {
            this.panning = true;
            if (Iso.inBounds(g.x, g.y)) {
              UI.inspectTile(g.x, g.y);
              document.getElementById('tile-inspector')?.classList.add('mobile-open');
            }
          } else {
            this.dragging = true;
            if (Iso.inBounds(g.x, g.y)) Builder.apply(g.x, g.y);
          }
        });

        c.addEventListener('pointermove', e => {
          if (this.pinching) return;
          const pt = getXY(e);
          const w = Iso.screenToWorld(pt.x, pt.y);
          const g = Iso.worldToGrid(w.x, w.y);
          State.hoverTile = g;

          if (this.panning) {
            State.camera.x -= (pt.x - this.lastX) / State.camera.zoom;
            State.camera.y -= (pt.y - this.lastY) / State.camera.zoom;
          } else if (this.dragging && Iso.inBounds(g.x, g.y)) {
            Builder.apply(g.x, g.y);
          }
          this.lastX = pt.x; this.lastY = pt.y;
        });

        window.addEventListener('pointerup', () => { this.dragging = false; this.panning = false; });

        c.addEventListener('wheel', e => {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.12 : 0.89;
          State.camera.zoom = Math.max(0.42, Math.min(1.85, State.camera.zoom * factor));
        }, { passive: false });

        c.addEventListener('touchstart', e => {
          if (e.touches.length >= 2) {
            this.pinching = true;
            this.dragging = false; this.panning = false;
            this.pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
          }
        }, { passive: true });
        c.addEventListener('touchmove', e => {
          if (e.touches.length >= 2) {
            const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
            if (this.pinchDist > 0) {
              State.camera.zoom = Math.max(0.42, Math.min(1.85, State.camera.zoom * (d / this.pinchDist)));
            }
            this.pinchDist = d;
          }
        }, { passive: true });
        const endPinch = e => {
          if (e.touches.length < 2) {
            this.pinching = false;
            this.pinchDist = 0;
          }
        };
        c.addEventListener('touchend', endPinch, { passive: true });
        c.addEventListener('touchcancel', endPinch, { passive: true });
      }
    };

    /* -------------------------------------------------------------------------
       UI CONTROLLER
       ------------------------------------------------------------------------- */
    const UI = {
      toastTimer: null,

      init() {
        document.getElementById('btn-start-game').onclick = () => {
          AudioSys.unlock();
          AudioSys.playEventPop();
          const resumed = PlatformSys.resumeSavedCity();
          State.started = true;
          document.getElementById('title-overlay').classList.add('hidden');
          LaunchQA.maybeStartOnboarding(resumed);
          this.showToast(resumed ? '💾 Welcome back, Mayor! Dhaka North awaits.' : 'Welcome to Dhaka North! Follow the 3-step checklist for +৳ 2,500!');
          window.NostalogicBridge.emit('GAME_STARTED', { city: State.cityName, resumed });
        };

        document.querySelectorAll('#build-dock .dock-btn').forEach(btn => {
          btn.onclick = () => {
            PlatformSys.cancelLandmarkPlacement();
            document.querySelectorAll('#build-dock .dock-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            State.activeCat = btn.dataset.cat;
            State.activeTool = null;
            Renderer.canvas.classList.toggle('tool-build', State.activeCat !== 'inspect');
            this.renderSubtools();
          };
        });

        document.querySelectorAll('.speed-btn').forEach(btn => {
          btn.onclick = () => { State.speed = Number(btn.dataset.speed); this.syncSpeedButtons(); };
        });

        document.getElementById('btn-wards').onclick = e => {
          State.overlays.wards = !State.overlays.wards;
          e.currentTarget.classList.toggle('active', State.overlays.wards);
        };
        document.getElementById('btn-traffic').onclick = e => {
          State.overlays.traffic = !State.overlays.traffic;
          e.currentTarget.classList.toggle('active', State.overlays.traffic);
        };

        document.getElementById('btn-zoom-in').onclick = () => State.camera.zoom = Math.min(1.85, State.camera.zoom * 1.18);
        document.getElementById('btn-zoom-out').onclick = () => State.camera.zoom = Math.max(0.42, State.camera.zoom * 0.85);
        document.getElementById('btn-cam-reset').onclick = () => Renderer.centerCamera();
        document.getElementById('btn-close-insp')?.addEventListener('click', () => {
          document.getElementById('tile-inspector')?.classList.remove('mobile-open');
        });
        document.getElementById('btn-fullscreen').onclick = () => {
          if (!document.fullscreenElement) document.getElementById('stage').requestFullscreen?.().catch(() => {});
          else document.exitFullscreen?.().catch(() => {});
        };

        document.getElementById('btn-ledger').onclick = () => { this.syncLedger(); document.getElementById('budget-modal').classList.add('open'); };
        document.getElementById('btn-poll').onclick = () => ElectionSys.openPollModal();
        document.getElementById('rng-tax').oninput = e => {
          State.taxRate = Number(e.target.value);
          Sim.recalculateAll(); this.syncLedger(); this.syncHUD();
        };

        const ap = document.getElementById('audio-popover');
        try {
          const savedAud = localStorage.getItem('mayor_of_dhaka_audio_v1');
          if (savedAud) State.audio = { ...State.audio, ...JSON.parse(savedAud) };
        } catch (e) {}
        const saveAudioPrefs = () => {
          try { localStorage.setItem('mayor_of_dhaka_audio_v1', JSON.stringify(State.audio)); } catch (e) {}
        };
        document.getElementById('btn-audio').onclick = () => ap.classList.toggle('open');
        document.getElementById('btn-close-audio').onclick = () => ap.classList.remove('open');
        document.getElementById('rng-vol').oninput = e => {
          State.audio.volume = Number(e.target.value) / 100;
          AudioSys.syncMaster();
          saveAudioPrefs();
        };
        document.getElementById('chk-sfx').onchange = e => { State.audio.sfx = e.target.checked; saveAudioPrefs(); };
        document.getElementById('chk-amb').onchange = e => { State.audio.amb = e.target.checked; saveAudioPrefs(); };
        document.getElementById('chk-bgm')?.addEventListener('change', e => { State.audio.bgm = e.target.checked; saveAudioPrefs(); });
        document.getElementById('chk-dusk').onchange = e => { State.audio.duskChime = e.target.checked; saveAudioPrefs(); };
        document.querySelectorAll('.sky-btn').forEach(b => b.onclick = () => {
          State.audio.skyMode = b.dataset.sky;
          this.syncAudioControls();
          saveAudioPrefs();
        });

        document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => {
          document.getElementById(b.dataset.close).classList.remove('open');
        });
      },

      syncAudioControls() {
        document.getElementById('rng-vol').value = Math.round(State.audio.volume * 100);
        document.getElementById('chk-sfx').checked = State.audio.sfx;
        document.getElementById('chk-amb').checked = State.audio.amb;
        const bgmChk = document.getElementById('chk-bgm');
        if (bgmChk) bgmChk.checked = State.audio.bgm !== false;
        document.getElementById('chk-dusk').checked = State.audio.duskChime;
        document.querySelectorAll('.sky-btn').forEach(b => b.classList.toggle('active', b.dataset.sky === State.audio.skyMode));
      },

      syncSpeedButtons() {
        document.querySelectorAll('.speed-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.speed) === State.speed));
      },

      renderSubtools() {
        const tray = document.getElementById('subtool-tray');
        const list = TOOLS[State.activeCat];
        if (!list) { tray.classList.remove('open'); tray.innerHTML = ''; return; }
        tray.innerHTML = '';
        list.forEach((tool, idx) => {
          const btn = document.createElement('button');
          btn.className = 'subtool-btn' + (idx === 0 ? ' active' : '');
          btn.innerHTML = `<span class="subtool-ico">${tool.ico}</span><span class="subtool-name">${tool.name}</span><span class="subtool-cost">৳ ${tool.cost}</span>`;
          btn.onclick = () => {
            tray.querySelectorAll('.subtool-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            State.activeTool = tool;
          };
          tray.appendChild(btn);
        });
        State.activeTool = list[0];
        tray.classList.add('open');
      },

      syncHUD() {
        const cityBtn = document.getElementById('btn-cities');
        if (cityBtn) cityBtn.textContent = `${State.cityId === 'dhaka-south' ? '🌉' : '🏛️'} ${State.cityName}`;
        document.getElementById('hud-treasury').textContent = Math.round(State.treasury).toLocaleString();
        const net = document.getElementById('hud-net');
        net.textContent = `(${State.netCashflow >= 0 ? '+' : ''}${State.netCashflow}/m)`;
        net.className = 'cashflow ' + (State.netCashflow >= 0 ? 'pos' : 'neg');
        document.getElementById('hud-pop').textContent = State.population.toLocaleString();
        document.getElementById('hud-mood').textContent = `${State.happiness}%`;
        const left = Math.max(1, Config.TERM_MONTHS - State.election.termMonth + 1);
        document.getElementById('hud-term').textContent = `T${State.election.termNumber} • ${left}m`;
        document.getElementById('hud-vote').textContent = `${Math.round(ElectionSys.getOverallVote())}%`;
        const s = Sim.getSeason();
        document.getElementById('hud-season-pill').textContent = `${s.ico} M${State.month} • ${s.label}`;
        document.getElementById('hud-won').textContent = State.platform.walletWon;

        const rEl = document.getElementById('rci-r');
        const cEl = document.getElementById('rci-c');
        const iEl = document.getElementById('rci-i');
        rEl.style.height = `${State.rci.r}%`; rEl.title = `Residential Demand: ${State.rci.r}%`;
        cEl.style.height = `${State.rci.c}%`; cEl.title = `Commercial Demand: ${State.rci.c}%`;
        iEl.style.height = `${State.rci.i}%`; iEl.title = `Industrial Demand: ${State.rci.i}%`;
      },

      syncLedger() {
        const l = State.ledger;
        const ledTitle = document.querySelector('#budget-modal h3');
        if (ledTitle) ledTitle.textContent = `💰 ${State.cityName} Municipal Ledger`;
        document.getElementById('led-res').textContent = `৳ ${l.res.toLocaleString()}`;
        document.getElementById('led-com').textContent = `৳ ${l.com.toLocaleString()}`;
        document.getElementById('led-ind').textContent = `৳ ${l.ind.toLocaleString()}`;
        document.getElementById('led-inc').textContent = `৳ ${(l.res + l.com + l.ind).toLocaleString()}`;
        document.getElementById('led-srv').textContent = `-৳ ${l.srv.toLocaleString()}`;
        document.getElementById('led-trn').textContent = `-৳ ${l.trn.toLocaleString()}`;
        document.getElementById('led-pwr').textContent = `${State.powerUse} / ${State.powerCap}`;
        document.getElementById('led-wat').textContent = `${State.waterUse} / ${State.waterCap}`;

        const setBar = (id, use, cap) => {
          const el = document.getElementById(id);
          if (!el) return;
          const pct = cap > 0 ? Math.min(100, Math.round((use / cap) * 100)) : 100;
          el.style.width = `${pct}%`;
          el.style.background = use > cap ? '#E82975' : (pct > 80 ? '#F7A600' : '#00DF89');
        };
        setBar('led-pwr-bar', State.powerUse, State.powerCap);
        setBar('led-wat-bar', State.waterUse, State.waterCap);

        const netEl = document.getElementById('led-net');
        if (netEl) {
          const n = Math.round(State.netCashflow);
          netEl.textContent = `${n >= 0 ? '+' : '-'}৳ ${Math.abs(n).toLocaleString()}`;
          netEl.style.color = n >= 0 ? '#00DF89' : '#E82975';
        }

        document.getElementById('led-tax-val').textContent = `${State.taxRate}%`;
        document.getElementById('rng-tax').value = State.taxRate;
        document.getElementById('led-tax-hint').textContent = State.taxRate <= 7 ? 'Voters love low taxes!' : (State.taxRate >= 12 ? 'High tax angers voters!' : 'Balanced for voters');

        const wBox = document.getElementById('led-wards');
        if (wBox) {
          wBox.innerHTML = State.wardStats.map(w => `
            <div class="ward-chip">
              <div class="ward-chip-top"><span class="ward-dot" style="background:${w.color}"></span><strong>${w.name}</strong><span>${w.mood}%</span></div>
              <div class="ward-chip-sub">${w.trait || ''} • Pop ${w.pop} • ৳${Math.round(w.tax || 0)}</div>
            </div>`).join('');
        }
      },

      jumpToAlert(kind) {
        let target = null;
        for (let y = 0; y < Config.GRID_SIZE && !target; y++) {
          for (let x = 0; x < Config.GRID_SIZE && !target; x++) {
            const t = State.grid[y][x];
            if (kind === 'flood' && t.flooded) target = t;
            else if (kind === 'crisis' && ROAD_TYPES.has(t.type) && t.traffic > 95) target = t;
            else if (kind === 'power' && ZONE_TYPES.has(t.type) && t.level > 0 && !t.powered) target = t;
          }
        }
        if (target) {
          Renderer.panToGrid(target.x, target.y, Math.max(State.camera.zoom, 1.0));
          State.hoverTile = { x: target.x, y: target.y };
          this.inspectTile(target.x, target.y);
          document.getElementById('tile-inspector')?.classList.add('mobile-open');
        } else if (kind === 'power') {
          this.syncLedger();
          document.getElementById('budget-modal').classList.add('open');
        }
      },

      renderAlertStack() {
        const el = document.getElementById('alert-stack');
        const items = [];
        if (State.loadShedding) items.push({ cls: 'power', kind: 'power', txt: '⚡ Load-Shedding — Tap to View' });
        if (State.floodedCount > 0) items.push({ cls: 'flood', kind: 'flood', txt: `🌊 ${State.floodedCount} Flooded — Tap to Find` });
        if (State.jammedRoads > 2) items.push({ cls: 'crisis', kind: 'crisis', txt: `🚦 ${State.jammedRoads} Jams — Tap to Find` });
        for (const m of State.activeModifiers) items.push({ cls: m.kind || 'event', kind: '', txt: `${m.label} • ${m.monthsLeft}m` });
        el.innerHTML = items.slice(0, 4).map(i => `<button type="button" class="alert-pill ${i.cls}" data-alert-kind="${i.kind}">${i.txt}</button>`).join('');
        el.querySelectorAll('[data-alert-kind]').forEach(btn => {
          const kind = btn.dataset.alertKind;
          if (!kind) return;
          btn.onclick = () => this.jumpToAlert(kind);
        });
      },

      inspectTile(x, y) {
        const t = State.grid[y][x];
        const activeWards = Iso.activeWards();
        const wardObj = activeWards[t.ward] || activeWards[0];
        const isSouth = State.cityId === 'dhaka-south';
        const names = {
          [TILE.GRASS]: 'Open Land', [TILE.WATER]: isSouth ? 'Buriganga River' : 'Hatirjheel Lake', [TILE.TREES]: 'Tropical Grove', [TILE.TOWNHALL]: 'City Corp. Bhaban',
          [TILE.ROAD]: 'Local Road', [TILE.AVENUE]: 'Wide Avenue', [TILE.RICKSHAW]: 'Rickshaw Lane', [TILE.BRIDGE]: isSouth ? 'Buriganga Bridge' : 'Hatirjheel Bridge', [TILE.FLYOVER]: 'City Flyover',
          [TILE.RES]: `Residential Lv ${t.level}`, [TILE.COM]: `Commercial Lv ${t.level}`, [TILE.IND]: `Industrial Lv ${t.level}`,
          [TILE.POWER]: 'DESCO Substation', [TILE.SOLAR]: 'Solar Microgrid', [TILE.WATER_PUMP]: 'WASA Water Pump',
          [TILE.BAZAAR]: 'Neighborhood Bazaar', [TILE.MOSQUE]: 'Ward Mosque', [TILE.SCHOOL]: 'Govt. School', [TILE.HOSPITAL]: 'City Hospital',
          [TILE.RICKSHAW_STAND]: 'Rickshaw Stand', [TILE.MRT_TRACK]: 'MRT Viaduct', [TILE.MRT_STATION]: 'MRT Metro Station',
          [TILE.DRAIN]: 'Storm Drain', [TILE.DRAIN_PUMP]: 'Drainage Pump'
        };
        document.getElementById('insp-title').textContent = names[t.type] || 'Tile';
        document.getElementById('insp-ward').textContent = `${wardObj.name} (${State.wardStats[t.ward]?.mood ?? 75}%)`;

        const chips = [];
        if (ZONE_TYPES.has(t.type)) {
          const hasRoad = Iso.hasAdjacent(x, y, n => ROAD_TYPES.has(n.type));
          document.getElementById('insp-sub').textContent = hasRoad ? (t.level === 0 ? 'Plot ready to grow.' : 'Active Dhaka neighborhood block.') : 'Connect an adjacent road to grow.';
          chips.push(t.powered ? ['ok', '⚡ Power OK'] : ['bad', '⚡ No Power']);
          chips.push(t.watered ? ['ok', '💧 Water OK'] : ['bad', '💧 No Water']);
          chips.push(t.flooded ? ['bad', '🌊 Flooded'] : ['ok', 'Dry ✓']);
        } else if (ROAD_TYPES.has(t.type)) {
          document.getElementById('insp-sub').textContent = `Traffic Load: ${t.traffic}%`;
          chips.push(t.traffic > 95 ? ['bad', '🚦 Rasta Jam!'] : (t.traffic > 65 ? ['warn', 'Busy'] : ['ok', 'Smooth ✓']));
          if (t.flooded) chips.push(['bad', '🌊 Flooded']);
        } else if (t.type === TILE.BAZAAR) {
          document.getElementById('insp-sub').textContent = 'Feeds nearby wards & boosts commercial tax.';
          chips.push(t.bazaarState === 'thriving' ? ['ok', '🌟 Thriving'] : (t.bazaarState === 'struggling' ? ['bad', '⚠ Struggling'] : ['warn', '✓ Steady']));
        } else {
          document.getElementById('insp-sub').textContent = `Grid (${x}, ${y}) • ${wardObj.name} Ward`;
        }
        document.getElementById('insp-chips').innerHTML = chips.map(([c, txt]) => `<span class="chip ${c}">${txt}</span>`).join('');
      },

      showToast(msg) {
        const el = document.getElementById('toast-banner');
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
      }
    };

    /* -------------------------------------------------------------------------
       MAIN GAME LOOP
       ------------------------------------------------------------------------- */
    let lastTime = performance.now();
    let blackoutTimer = 0;

    function gameLoop(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (State.started && State.speed > 0) {
        const mult = State.speed === 1 ? 1 : (State.speed === 2 ? 2.2 : 3.8);
        State.monthAccum += dt * 1000 * mult;
        State.timeOfDay = (State.timeOfDay + dt * 0.012 * mult) % 1;

        if (State.monthAccum >= Config.MONTH_MS) {
          State.monthAccum -= Config.MONTH_MS;
          Sim.tickMonth();
        }
        blackoutTimer += dt;
        if (blackoutTimer >= 3.5) {
          blackoutTimer = 0;
          if (State.loadShedding) { State.blackoutPhase = (State.blackoutPhase + 1) % 3; Sim.recalculateAll(); }
        }
      }

      TrafficSim.update(dt);
      FX.update(dt);
      AudioSys.updateAmbience(dt);
      Renderer.render(now);
      requestAnimationFrame(gameLoop);
    }

    window.onload = () => {
      MapGen.createFresh();
      if (typeof SpriteBank !== 'undefined') SpriteBank.init();
      Renderer.init();
      Input.init();
      UI.init();
      PlatformSys.init();
      LaunchQA.init();
      TrafficSim.init();
      Sim.recalculateAll();
      TrafficSim.syncCount();
      UI.syncHUD();
      UI.syncAudioControls();

      window.addEventListener('resize', () => Renderer.resize());
      window.NostalogicBridge.emit('GAME_READY', { city: State.cityName, version: '1.0.0', phase: 10 });
      requestAnimationFrame(gameLoop);
    };
