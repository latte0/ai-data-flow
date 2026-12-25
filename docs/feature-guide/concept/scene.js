// 時刻 t の絵を必ず同じに描く。window.seek(秒) を1コマずつ呼んで撮影する。
(function () {
  var T = window.TIMINGS, S = {}
  T.scenes.forEach(function (s) { S[s.id] = s })
  document.querySelectorAll('[data-t]').forEach(function (el) {
    var p = el.getAttribute('data-t').split('-'), a = S[p[0]], b = S[p[p.length - 1]]
    el.style.setProperty('--s', a.start + 's'); el.style.setProperty('--e', b.end + 's'); el.style.setProperty('--d', (b.end - a.start) + 's')
  })
  var clamp = function (x) { return Math.max(0, Math.min(1, x)) }
  var smooth = function (x) { x = clamp(x); return x * x * (3 - 2 * x) }
  var expo = function (x) { x = clamp(x); return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x) }
  var mix = function (a, b, k) { return a + (b - a) * k }
  var seed = 11, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  var el = function (html, parent) { var d = document.createElement('div'); d.innerHTML = html; var n = d.firstChild; parent.append(n); return n }

  /* ---- 点の集まり: 散らばり → 脳の形 → 日本 ---- */
  var N = 640, pts = []
  for (var i = 0; i < N; i++) {
    var u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u)
    var x = r * Math.cos(a), y = u, z = r * Math.sin(a), inside = rnd() < .22 ? .55 + rnd() * .35 : 1
    // 左右の半球の間に溝、表面にしわ、下側を平らにする
    var fold = 1 + .055 * Math.sin(9 * y + 6 * z) + .045 * Math.sin(11 * z - 5 * y)
    var bx = x * .86 * fold * inside + (x > 0 ? .07 : -.07), by = (y < -.45 ? -.45 + (y + .45) * .35 : y) * .92 * fold * inside, bz = z * 1.16 * fold * inside
    if (i % 9 === 0) { bx = x * .42; by = -.62 + y * .2; bz = -.72 + z * .3 } // 小脳
    pts.push({ b: [bz, by + .06, bx], f: [(rnd() - .5) * 6.4, (rnd() - .5) * 3.8, (rnd() - .5) * 4.4], w: rnd() * 6.28, big: rnd() < .1 ? 2 : 1 })
  }
  var edges = []
  pts.forEach(function (p, i) {
    var near = pts.map(function (q, j) { var dx = p.b[0] - q.b[0], dy = p.b[1] - q.b[1], dz = p.b[2] - q.b[2]; return [dx * dx + dy * dy + dz * dz, j] }).sort(function (m, n) { return m[0] - n[0] })
    for (var k = 1; k <= 3; k++) if (near[k][1] > i || k === 1) edges.push({ i: i, j: near[k][1], ph: rnd(), sp: .25 + rnd() * .5, live: rnd() < .2 })
  })
  // 日本の形: 脳の点を、北にあるものから順に割り当てる（点が大きく交差しない）
  var order = pts.map(function (p, i) { return i }).sort(function (m, n) { return pts[n].b[1] - pts[m].b[1] })
  window.JAPAN.slice().sort(function (m, n) { return n[1] - m[1] }).forEach(function (m, k) { pts[order[k]].m = m })
  var coast = []
  pts.forEach(function (p, i) {
    pts.map(function (q, j) { return [Math.hypot(p.m[0] - q.m[0], p.m[1] - q.m[1]), j] }).sort(function (m, n) { return m[0] - n[0] }).slice(1, 4)
      .forEach(function (n) { if (n[0] < .12 && (n[1] > i || pts[n[1]].m[1] > p.m[1])) coast.push([i, n[1]]) })
  })
  // 東京から各地へ伸びる光（経度・緯度は japan.py と同じ換算）
  var city = function (lon, lat) { return [(lon - 137.2) * .7986 / 7, (lat - 38.2) / 7] }
  var tokyo = city(139.75, 35.68), arcs = [[141.35, 43.06], [140.87, 38.27], [139.04, 37.92], [136.65, 36.56], [136.9, 35.18], [135.5, 34.69], [132.46, 34.4], [134.05, 34.34], [130.4, 33.59], [130.56, 31.6], [127.68, 26.21]].map(function (c, i) { return { to: city(c[0], c[1]), at: 1.5 + i * .3 } })
  var cv = document.getElementById('net'), g = cv.getContext('2d'), VW = 1920, VH = 1080, fixed = null
  var glow = function (color) { var c = document.createElement('canvas'); c.width = c.height = 64; var q = c.getContext('2d'), h = q.createRadialGradient(32, 32, 0, 32, 32, 32); h.addColorStop(0, '#fff'); h.addColorStop(.18, color); h.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = h; q.fillRect(0, 0, 64, 64); return c }
  var ice = glow('rgba(110,205,255,.85)'), warm = glow('rgba(255,190,120,.9)')
  // 場面ごとの見え方: 中心x, 中心y, 大きさ, まとまり(0散らばり-1脳), 濃さ, 日本の形(0-1), 赤み(0-1)
  var look = {
    q1: [960, 540, 420, 0, .8, 0, 0], q2: [960, 540, 470, 0, .34, 0, 1], q3: [960, 540, 500, 0, .26, 0, 1], q4: [960, 540, 520, 0, .3, 0, 1],
    s3: [1400, 540, 400, 1, 1, 0, 0], s4: [1500, 300, 900, 1, .16, 0, 0], s5: [1300, 760, 1000, 1, .14, 0, 0], s6: [960, 540, 1100, 1, .12, 0, 0], s7: [500, 540, 1000, 1, .13, 0, 0],
    s8: [960, 590, 520, 1, .5, 0, 0], s9: [960, 540, 1000, 1, .14, 0, 0], s10: [960, 540, 1100, 1, .13, 0, 0], s11: [1400, 390, 330, 1, 1, 1, 0], s12: [1400, 390, 330, 1, 1, 1, 0],
  }
  function state(t) {
    var out = look.q1.slice()
    T.scenes.forEach(function (s) {
      if (t < s.start - .15) return
      var slow = s.id === 's3' ? 2.6 : s.id === 's11' ? 2.4 : 1.3
      var k = smooth((t - s.start + .15) / slow), to = look[s.id]
      out = out.map(function (v, i) { return mix(v, to[i], k) })
    })
    return out
  }
  function net(t) {
    var s = fixed || state(t), cx = s[0], cy = s[1], R = s[2], form = s[3], alpha = s[4], land = s[5] || 0, heat = s[6] || 0
    g.globalCompositeOperation = 'source-over'
    var bg = g.createLinearGradient(0, 0, VW, VH); bg.addColorStop(0, '#040b34'); bg.addColorStop(.55, '#061250'); bg.addColorStop(1, '#030824')
    g.fillStyle = bg; g.fillRect(0, 0, VW, VH)
    g.globalCompositeOperation = 'lighter'
    ;[[.25 + .06 * Math.sin(t * .21), .3, '24,90,220', .34], [.78 + .05 * Math.cos(t * .17), .62 + .05 * Math.sin(t * .23), '20,150,210', .26], [.5, 1.05, '60,70,220', .3]].forEach(function (b) {
      var h = g.createRadialGradient(b[0] * VW, b[1] * VH, 0, b[0] * VW, b[1] * VH, Math.max(VW, VH) * .47); h.addColorStop(0, 'rgba(' + b[2] + ',' + b[3] + ')'); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(0, 0, VW, VH)
    })
    if (heat > 0) { var hh = g.createRadialGradient(VW * .5, VH * 1.02, 0, VW * .5, VH * 1.02, VW * .62); hh.addColorStop(0, 'rgba(230,80,50,' + (.24 * heat).toFixed(3) + ')'); hh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = hh; g.fillRect(0, 0, VW, VH) }
    var ry = t * .2 + .5, rx = -.16 + .05 * Math.sin(t * .3), cyr = Math.cos(ry), syr = Math.sin(ry), cxr = Math.cos(rx), sxr = Math.sin(rx)
    var P = pts.map(function (p) {
      var k = smooth(form * 1.35 - p.w / 6.28 * .35)
      var x = mix(p.f[0] + .12 * Math.sin(t * .4 + p.w), p.b[0], k), y = mix(p.f[1] + .1 * Math.cos(t * .33 + p.w * 2), p.b[1], k), z = mix(p.f[2], p.b[2], k)
      var turn = k, X = mix(x, x * cyr + z * syr, turn), Z = mix(z, -x * syr + z * cyr, turn), Y = y * cxr - Z * sxr; Z = y * sxr + Z * cxr
      if (land > 0) { var l = smooth(land * 1.4 - (p.w / 6.28) * .4); X = mix(X, p.m[0], l); Y = mix(Y, p.m[1] + .006 * Math.sin(t * 1.1 + p.w), l); Z = mix(Z, 0, l) }
      var d = 3.6 / (3.6 + Z); return [cx + X * R * d, cy - Y * R * d, d, Z]
    })
    var wire = smooth((form - .55) / .45) * alpha * (1 - smooth(land * 2.4))
    if (wire > .01) {
      g.lineWidth = 1.1
      edges.forEach(function (e) {
        var a = P[e.i], b = P[e.j], depth = clamp((a[2] - .72) / .7)
        g.strokeStyle = 'rgba(110,200,255,' + (wire * (.1 + .5 * depth)).toFixed(3) + ')'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke()
        if (e.live) { var f = (t * e.sp + e.ph) % 1, sz = 11 * a[2]; g.globalAlpha = wire * .9 * depth; g.drawImage(warm, mix(a[0], b[0], f) - sz, mix(a[1], b[1], f) - sz, sz * 2, sz * 2); g.globalAlpha = 1 }
      })
    }
    var shore = smooth((land - .55) / .45) * alpha
    if (shore > .01) {
      g.lineWidth = 1.3; g.strokeStyle = 'rgba(120,210,255,' + (.55 * shore).toFixed(3) + ')'; g.beginPath()
      coast.forEach(function (e) { g.moveTo(P[e[0]][0], P[e[0]][1]); g.lineTo(P[e[1]][0], P[e[1]][1]) }); g.stroke()
      arcs.forEach(function (c, n) {
        var s0 = t - S.s11.start - c.at, k = smooth(s0 / 1.1); if (k <= 0) return
        var ax = cx + tokyo[0] * R, ay = cy - tokyo[1] * R, bx = cx + c.to[0] * R, by = cy - c.to[1] * R, len = Math.hypot(bx - ax, by - ay)
        var mx = (ax + bx) / 2 + (by - ay) * .22, my = (ay + by) / 2 - Math.abs(bx - ax) * .22 - len * .12
        var on = function (f) { var h = 1 - f; return [h * h * ax + 2 * h * f * mx + f * f * bx, h * h * ay + 2 * h * f * my + f * f * by] }
        g.lineWidth = 2.4; g.strokeStyle = 'rgba(255,205,140,' + (.6 * shore).toFixed(3) + ')'; g.beginPath(); g.moveTo(ax, ay)
        for (var f = 1; f <= 24; f++) { var o = on(k * f / 24); g.lineTo(o[0], o[1]) } g.stroke()
        var head = k < 1 ? k : (t * .42 + n * .37) % 1, h2 = on(head), hs = k < 1 ? 26 : 17
        g.globalAlpha = shore; g.drawImage(warm, h2[0] - hs, h2[1] - hs, hs * 2, hs * 2)
        if (k >= 1) { var bs = 24 + 5 * Math.sin(t * 2 + n); g.drawImage(warm, bx - bs, by - bs, bs * 2, bs * 2) }
        g.globalAlpha = 1
      })
      g.globalAlpha = shore; g.drawImage(warm, cx + tokyo[0] * R - 38, cy - tokyo[1] * R - 38, 76, 76); g.globalAlpha = 1
    }
    pts.forEach(function (p, i) {
      var q = P[i], sz = mix(4.5 + 5 * p.big, 6.5 + 2 * p.big, land) * q[2] * (1 + .25 * Math.sin(t * 1.4 + p.w)); if (q[2] <= 0) return
      g.globalAlpha = clamp(alpha * clamp(.15 + (q[2] - .6) * 1.1)); g.drawImage(ice, q[0] - sz, q[1] - sz, sz * 2, sz * 2)
    })
    g.globalAlpha = 1
    // 集まった瞬間の光
    var flash = t - S.s3.start - 2.1; if (flash > 0 && flash < 1.6) { var k2 = flash / 1.6; g.strokeStyle = 'rgba(168,228,255,' + (.7 * (1 - k2) * (1 - k2)).toFixed(3) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 300 + 900 * expo(k2), 0, 6.3); g.stroke() }
  }

  /* ---- 散らばった断片 ---- */
  var F = [
    ['チャット', 'この仕様、誰が決めましたか？', -600, -330, 120], ['Excel', '課題管理表_最新_修正2.xlsx', 400, -370, -80], ['会議', '「前回の件、どう決まった？」', -130, -420, -300],
    ['メール', 'Re: Re: Re: 要件の確認', 690, -200, 0], ['付箋', '10万円以上は部長へ', -730, 130, 60], ['WBS', 'WBS_v7_確定.xlsx', 640, 230, 240], ['担当者の記憶', '月末だけ手順が違う', -600, 290, -40],
    ['共有フォルダ', '業務マニュアル（2019年版）', -60, 390, 80], ['チャット', '前任の方に聞かないと…', 190, -230, -520], ['議事録', '第4回_議事録_最終.docx', -330, -190, -620], ['設計書', '画面一覧_旧.xlsx', 330, 230, -560],
  ]
  var box = document.getElementById('fragments')
  F.forEach(function (f) { f.node = el('<div class="frag"><small>' + f[0] + '</small>' + f[1] + '</div>', box); f.w = rnd() * 6.28 })
  function frags(t) {
    var gone = t - S.q2.start, join = t - S.s3.start
    F.forEach(function (f, i) {
      // 最初は漂い、困りごとの間は奥で薄くなり、Brain Pro の登場で脳の中心へ吸い込まれる
      var inn = expo((t - .25 - i * .13) / 1.3), back = smooth((gone + .1 - i * .04) / .9), pull = clamp((join - .1 - i * .07) / 1.25); pull = pull * pull * pull
      var show = smooth((join + .5) / .6), far = back * (1 - show), drift = Math.min(t, 6) * 9
      var x = f[2] * (1.25 - .25 * inn) + 14 * Math.sin(t * .5 + f.w), y = f[3] + 12 * Math.cos(t * .45 + f.w), z = f[4] + drift - 500 * (1 - inn) - 520 * far
      f.node.style.opacity = (inn * (f[4] < -300 ? .5 : 1) * .95 * (1 - .93 * far) * (1 - smooth((pull - .72) / .28))).toFixed(3)
      f.node.style.transform = 'translate(-50%,-50%) translate3d(' + mix(x, 440, pull).toFixed(1) + 'px,' + mix(y, 0, pull).toFixed(1) + 'px,' + mix(z, -300, pull).toFixed(1) + 'px) rotateY(' + (12 * Math.sin(t * .24 + f.w)).toFixed(2) + 'deg) rotateZ(' + (3.5 * Math.sin(t * .3 + f.w * 2) + pull * 70 * (i % 2 ? 1 : -1)).toFixed(2) + 'deg) scale(' + mix(1, .12, pull).toFixed(3) + ')'
      f.node.style.filter = 'blur(' + (far * 7 + (f[4] < -300 ? 2.2 : 0)).toFixed(1) + 'px)'
    })
  }

  /* ---- 同じ作業なのに、3つの資料で書いてあることが違う ---- */
  var files = document.getElementById('files')
  var bar = function (w) { return '<div class="line" style="width:' + w + 'px"></div>' }
  var sheets = [['課題管理表_v7.xlsx', '#5ff0c4', '対応中'], ['WBS_最新_修正2.xlsx', '#4cc9ff', '完了'], ['第4回_議事録_最終.docx', '#b7a4ff', '保留']].map(function (f, i) {
    return el('<div class="file" style="left:' + (90 + i * 600) + 'px;--c:' + f[1] + '"><h3><i></i>' + f[0] + '</h3>' + bar(400 - i * 60) + bar(300 + i * 70) + '<div class="hit"><span>在庫データの連携</span><b>' + f[2] + '</b></div>' + bar(430 - i * 40) + bar(260 + i * 60) + bar(380 - i * 90) + '</div>', files)
  })
  var ne = [660, 1260].map(function (x) { return el('<div class="ne" style="left:' + x + 'px">≠</div>', files) })
  function differ(t) {
    var s = t - S.q3.start
    sheets.forEach(function (n, i) {
      var k = expo((s - .1 - i * .95) / 1.1), on = smooth((s - 3.0 - i * .2) / .5)
      n.style.opacity = clamp(k * 1.4); n.style.setProperty('--on', on.toFixed(3))
      n.style.transform = 'translate3d(0,' + (260 * (1 - k) + 8 * Math.sin(t * .9 + i * 1.7)).toFixed(1) + 'px,' + (-700 * (1 - k)).toFixed(1) + 'px) rotateY(' + ((1 - i) * 15 + (1 - k) * -34).toFixed(2) + 'deg) rotateX(' + (4 + 20 * (1 - k)).toFixed(2) + 'deg)'
    })
    ne.forEach(function (n, i) { var k = expo((s - 3.8 - i * .2) / .55); n.style.opacity = clamp(k * 2); n.style.transform = 'translateZ(140px) scale(' + (mix(2.1, 1, k) + .04 * Math.sin(t * 5 + i)).toFixed(3) + ')' })
  }

  /* ---- 担当が替わるたびに、伝わる内容が減る ---- */
  var relay = document.getElementById('relay'), memos = [], COL = 12, ROW = 6
  var man = '<svg viewBox="0 0 64 64" fill="none" stroke="#a8e4ff" stroke-width="2.6"><circle cx="32" cy="22" r="11"/><path d="M11 56c2-13 10-19 21-19s19 6 21 19"/></svg>'
  var people = [['最初の担当', '2024年'], ['次の担当', '2025年'], ['今の担当', '2026年']].map(function (p, i) { return el('<div class="person" style="left:' + (360 + i * 600) + 'px">' + man + p[0] + '<small>' + p[1] + '</small></div>', relay) })
  for (var m = 0; m < COL * ROW; m++) { var keep = rnd(); memos.push({ c: m % COL, r: Math.floor(m / COL), last: keep < .1 ? 2 : keep < .42 ? 1 : 0, w: rnd(), dots: [0, 1, 2].map(function (i) { return { off: el('<i class="memo off"></i>', relay), on: el('<i class="memo"></i>', relay) } }) }) }
  function handover(t) {
    var s = t - S.q4.start
    people.forEach(function (n, i) { var k = expo((s - .1 - i * 1.05) / .8); n.style.opacity = k; n.style.transform = 'translateY(' + (50 * (1 - k)).toFixed(1) + 'px)' })
    memos.forEach(function (d) {
      var x0 = 360 - (COL - 1) * 18 + d.c * 36 - 11, y0 = 640 + d.r * 44
      d.dots.forEach(function (dot, i) {
        var born = .1 + i * 1.05, show = expo((s - born - .2) / .7)
        dot.off.style.opacity = i ? show : 0; dot.off.style.transform = 'translate(' + (x0 + i * 600) + 'px,' + y0 + 'px)'
        // 前の担当から飛んでくる。伝わらない分は、途中で落ちて消える
        var k = i ? smooth((s - born - d.w * .55) / .75) : show, lost = d.last < i, prev = d.last < i - 1
        var x = i ? mix(x0 + (i - 1) * 600, x0 + i * 600, lost ? k * .62 : k) : x0, y = y0 - (i ? Math.sin(Math.PI * k) * 60 : 0) + (lost ? k * k * 330 : 0)
        dot.on.style.opacity = prev ? 0 : (i ? clamp(k * 8) : k) * (lost ? 1 - smooth((k - .35) / .6) : 1)
        dot.on.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'
      })
    })
  }

  /* ---- ガントと数字 ---- */
  var gt = document.getElementById('gantt'), bars = []
  ;['1月', '2月', '3月'].forEach(function (m, i) { el('<div class="m" style="left:' + (430 + i * 250) + 'px;width:250px">' + m + '</div>', gt) })
  ;[['要件を決める', '高橋', 0, 190], ['在庫データをつなぐ', '山本', 170, 200], ['発注案の自動作成', '高橋', 250, 250], ['操作の練習', '佐藤', 430, 130], ['5品目で試す', '田中', 540, 200]].forEach(function (r, i) {
    var top = 100 + i * 114
    el('<div class="r" style="top:' + top + 'px">' + r[0] + '<small>' + r[1] + '</small></div>', gt)
    bars.push(el('<div class="bar' + (i === 4 ? ' last' : '') + '" style="left:' + (430 + r[2]) + 'px;top:' + (top + 10) + 'px;width:' + r[3] + 'px"></div>', gt))
  })
  function work(t) {
    var s = t - S.s7.start
    bars.forEach(function (b, i) { b.style.transform = 'scaleX(' + expo((s - .7 - i * .32) / 1.1).toFixed(4) + ')' })
    var k = smooth((s - 4.0) / 1.4), v = Math.round(mix(10, 2, k))
    document.getElementById('kpi').textContent = v; document.getElementById('meter').style.width = (mix(4, 100, k)).toFixed(1) + '%'
  }

  /* ---- つながり ---- */
  var H = [['業務', '発注書をFAXで送る', 960, 330, 1], ['画面', '発注入力', 1460, 440, 1], ['課題', 'FAXと台帳に二重入力', 1500, 730, 1], ['タスク', '発注書をデータで送る', 960, 880, 1], ['会議', '第4回の決定事項', 420, 730, 0], ['データ', '発注明細', 460, 440, 0]]
  var hubs = document.getElementById('hubs'), links = document.getElementById('links')
  H.forEach(function (h) { h.node = el('<div class="hub" style="left:' + h[2] + 'px;top:' + h[3] + 'px"><div><small>' + h[0] + '</small>' + h[1] + '</div></div>', hubs) })
  var L = [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 0], [4, 5, 0], [5, 0, 0], [0, 2, 0], [5, 1, 0], [4, 0, 0], [5, 3, 0]].map(function (e) {
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'line'), a = H[e[0]], b = H[e[1]]
    p.setAttribute('x1', a[2]); p.setAttribute('y1', a[3]); p.setAttribute('x2', b[2]); p.setAttribute('y2', b[3]); links.append(p)
    return { node: p, a: a, b: b, path: e[2] }
  })
  var spark = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); spark.setAttribute('r', 11); spark.style.cssText = 'fill:#fff;filter:drop-shadow(0 0 18px #ffd27a) drop-shadow(0 0 8px #ffd27a)'; links.append(spark)
  function linked(t) {
    var s = t - S.s8.start, trail = (s - 4.6) / .85 // 後半: 作業 → 画面 → 課題 → タスクの順にたどる
    H.forEach(function (h, i) {
      var k = expo((s - .5 - i * .22) / .9), on = h[4] && trail >= i - .05
      h.node.style.opacity = k.toFixed(3); h.node.style.transform = 'translate(-50%,-50%) translateY(' + (7 * Math.sin(t * .8 + i)).toFixed(1) + 'px) scale(' + (mix(.7, 1, k) * (on ? 1.09 : 1)).toFixed(3) + ')'
      h.node.className = 'hub' + (on ? ' on' : '')
    })
    L.forEach(function (l, i) {
      var k = smooth((s - 1.5 - i * .15) / .8), hot = l.path && trail >= i + .95
      l.node.style.cssText = 'stroke:' + (hot ? '#ffd27a' : '#6cc8ff') + ';stroke-width:' + (hot ? 5 : 2) + ';opacity:' + (k * (hot ? 1 : .55)).toFixed(3)
    })
    var on = trail > 0 && trail < 3; spark.style.opacity = on ? 1 : 0
    if (on) { var n = Math.floor(trail), f = smooth(trail - n), a = H[n], b = H[n + 1]; spark.setAttribute('cx', mix(a[2], b[2], f)); spark.setAttribute('cy', mix(a[3], b[3], f)) }
  }

  /* ---- AI ---- */
  var ask = document.querySelector('.ask'), full = ask.textContent
  function ai(t) {
    var s = t - S.s9.start; ask.textContent = full.slice(0, Math.max(0, Math.round((s - .6) * 18))) || '　'
    ;['b1', 'b2'].forEach(function (id, i) { var f = ((s * .9) + i * .5) % 1; var c = document.getElementById(id); c.setAttribute('cx', i ? mix(1090, 860, f) : mix(860, 1090, f)); c.style.opacity = s > 1.7 ? Math.sin(f * Math.PI) : 0 })
  }

  /* ---- 次の案件へ ---- */
  var cs = document.getElementById('cases'), chips = []
  ;['発注業務の改善', '出荷業務の改善', '在庫管理の改善'].forEach(function (n, i) { el('<div class="case" style="left:' + (130 + i * 580) + 'px"><h3>' + n + '</h3></div>', cs) })
  ;['業務フロー', '課題と原因', '打ち手と効果', '会議で決めたこと'].forEach(function (n, r) { for (var c = 0; c < 3; c++) chips.push({ node: el('<div class="chip" style="top:' + (428 + r * 98) + 'px">' + n + '</div>', cs), r: r, c: c }) })
  function next(t) {
    var s = t - S.s10.start
    document.querySelectorAll('.case').forEach(function (n, i) { var k = expo((s - .2 - i * .25) / 1); n.style.opacity = k; n.style.transform = 'translateY(' + (70 * (1 - k)).toFixed(1) + 'px)' })
    chips.forEach(function (c) {
      var start = c.c === 0 ? .7 + c.r * .15 : 1.6 + (c.c - 1) * 1.35 + c.r * .16, k = c.c === 0 ? expo((s - start) / .8) : smooth((s - start) / 1.0)
      var home = 164 + c.c * 580, from = c.c === 0 ? home : home - 580
      c.node.style.left = mix(from, home, k).toFixed(1) + 'px'; c.node.style.opacity = c.c === 0 ? k : clamp(k * 6); c.node.style.zIndex = 5 - c.c
    })
  }

  // 静止画: 大きさ・倍率・見え方 [中心x, 中心y, 大きさ, まとまり, 濃さ] を指定して1枚描く
  window.poster = function (w, h, scale, look, t) {
    VW = w; VH = h; fixed = look; cv.width = w * scale; cv.height = h * scale; g.setTransform(scale, 0, 0, scale, 0, 0); net(t)
    var url = cv.toDataURL('image/jpeg', .94)
    VW = 1920; VH = 1080; fixed = null; cv.width = 1920; cv.height = 1080; return url
  }

  var anims = null
  window.seek = function (t) {
    if (!anims) { anims = document.getAnimations(); anims.forEach(function (a) { a.pause() }) }
    anims.forEach(function (a) { a.currentTime = t * 1000 })
    net(t); frags(t); differ(t); handover(t); work(t); linked(t); ai(t); next(t)
  }
  var q = /[?&]t=([\d.]+)/.exec(location.search)
  if (q) window.seek(parseFloat(q[1]))
  else if (!navigator.webdriver) { var zero = performance.now(); (function loop() { window.seek(((performance.now() - zero) / 1000) % T.total); requestAnimationFrame(loop) })() }
})()
