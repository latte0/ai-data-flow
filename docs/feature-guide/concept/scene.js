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

  /* ---- 点の集まり: 散らばり → 脳の形 ---- */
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
  var cv = document.getElementById('net'), g = cv.getContext('2d'), VW = 1920, VH = 1080, fixed = null
  var glow = function (color) { var c = document.createElement('canvas'); c.width = c.height = 64; var q = c.getContext('2d'), h = q.createRadialGradient(32, 32, 0, 32, 32, 32); h.addColorStop(0, '#fff'); h.addColorStop(.18, color); h.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = h; q.fillRect(0, 0, 64, 64); return c }
  var ice = glow('rgba(110,205,255,.85)'), warm = glow('rgba(255,190,120,.9)')
  // 場面ごとの見え方: 中心x, 中心y, 大きさ, まとまり(0散らばり-1脳), 濃さ
  var look = { s1: [960, 540, 420, 0, .75], s2: [960, 540, 470, 0, .32], s3: [1430, 540, 390, 1, 1], s4: [1500, 300, 900, 1, .16], s5: [1300, 760, 1000, 1, .14], s6: [960, 540, 1100, 1, .12], s7: [500, 540, 1000, 1, .13], s8: [960, 590, 520, 1, .5], s9: [960, 540, 1000, 1, .14], s10: [960, 540, 1100, 1, .13], s11: [960, 330, 300, 1, 1] }
  function state(t) {
    var cur = look.s1, out = cur.slice()
    T.scenes.forEach(function (s) {
      if (t < s.start - .15) return
      var slow = s.id === 's3' ? 2.6 : s.id === 's11' ? 1.8 : 1.3
      var k = smooth((t - s.start + .15) / slow), to = look[s.id]
      out = out.map(function (v, i) { return mix(v, to[i], k) })
    })
    return out
  }
  function net(t) {
    var s = fixed || state(t), cx = s[0], cy = s[1], R = s[2], form = s[3], alpha = s[4]
    g.globalCompositeOperation = 'source-over'
    var bg = g.createLinearGradient(0, 0, VW, VH); bg.addColorStop(0, '#040b34'); bg.addColorStop(.55, '#061250'); bg.addColorStop(1, '#030824')
    g.fillStyle = bg; g.fillRect(0, 0, VW, VH)
    g.globalCompositeOperation = 'lighter'
    ;[[.25 + .06 * Math.sin(t * .21), .3, '24,90,220', .34], [.78 + .05 * Math.cos(t * .17), .62 + .05 * Math.sin(t * .23), '20,150,210', .26], [.5, 1.05, '60,70,220', .3]].forEach(function (b) {
      var h = g.createRadialGradient(b[0] * VW, b[1] * VH, 0, b[0] * VW, b[1] * VH, Math.max(VW, VH) * .47); h.addColorStop(0, 'rgba(' + b[2] + ',' + b[3] + ')'); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(0, 0, VW, VH)
    })
    var ry = t * .2 + .5, rx = -.16 + .05 * Math.sin(t * .3), cyr = Math.cos(ry), syr = Math.sin(ry), cxr = Math.cos(rx), sxr = Math.sin(rx)
    var P = pts.map(function (p) {
      var k = smooth(form * 1.35 - p.w / 6.28 * .35)
      var x = mix(p.f[0] + .12 * Math.sin(t * .4 + p.w), p.b[0], k), y = mix(p.f[1] + .1 * Math.cos(t * .33 + p.w * 2), p.b[1], k), z = mix(p.f[2], p.b[2], k)
      var turn = k, X = mix(x, x * cyr + z * syr, turn), Z = mix(z, -x * syr + z * cyr, turn), Y = y * cxr - Z * sxr; Z = y * sxr + Z * cxr
      var d = 3.6 / (3.6 + Z); return [cx + X * R * d, cy - Y * R * d, d, Z]
    })
    var wire = smooth((form - .55) / .45) * alpha
    if (wire > .01) {
      g.lineWidth = 1.1
      edges.forEach(function (e) {
        var a = P[e.i], b = P[e.j], depth = clamp((a[2] - .72) / .7)
        g.strokeStyle = 'rgba(110,200,255,' + (wire * (.1 + .5 * depth)).toFixed(3) + ')'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke()
        if (e.live) { var f = (t * e.sp + e.ph) % 1, sz = 11 * a[2]; g.globalAlpha = wire * .9 * depth; g.drawImage(warm, mix(a[0], b[0], f) - sz, mix(a[1], b[1], f) - sz, sz * 2, sz * 2); g.globalAlpha = 1 }
      })
    }
    pts.forEach(function (p, i) {
      var q = P[i], sz = (4.5 + 5 * p.big) * q[2] * (1 + .25 * Math.sin(t * 1.4 + p.w)); if (q[2] <= 0) return
      g.globalAlpha = clamp(alpha * clamp(.15 + (q[2] - .6) * 1.1)); g.drawImage(ice, q[0] - sz, q[1] - sz, sz * 2, sz * 2)
    })
    g.globalAlpha = 1
    // 集まった瞬間の光
    var flash = t - S.s3.start - 2.1; if (flash > 0 && flash < 1.6) { var k2 = flash / 1.6; g.strokeStyle = 'rgba(168,228,255,' + (.7 * (1 - k2) * (1 - k2)).toFixed(3) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 300 + 900 * expo(k2), 0, 6.3); g.stroke() }
  }

  /* ---- 散らばった断片 ---- */
  var F = [
    ['チャット', '在庫、また合わないです', -620, -300, 120], ['Excel', '発注台帳_最新_修正2.xlsx', 380, -350, -80], ['会議', '「前回の件、どう決まった？」', -160, -390, -300],
    ['メール', 'Re: Re: 納期の確認', 690, -190, 0], ['付箋', '10万円以上は部長へ', -700, 110, 60], ['FAX', '発注書 12枚', 610, 240, 240], ['担当者の記憶', '月末は多めに発注する', -560, 290, -40],
    ['共有フォルダ', '業務マニュアル（2019年版）', -40, 380, 80], ['チャット', 'その手順、誰に聞けばいいですか', 170, -210, -520], ['Excel', '在庫一覧_コピー.xlsx', -330, -170, -620], ['メール', '見積もりを送ります', 330, 210, -560],
  ]
  var box = document.getElementById('fragments')
  F.forEach(function (f) { f.node = el('<div class="frag"><small>' + f[0] + '</small>' + f[1] + '</div>', box); f.w = rnd() * 6.28 })
  function frags(t) {
    var gone = t - S.s2.start
    F.forEach(function (f, i) {
      var inn = expo((t - .25 - i * .13) / 1.3), out = smooth((gone - .8 - i * .24) / 1.5), drift = t * 9
      f.node.style.opacity = (inn * (1 - out) * (f[4] < -300 ? .5 : 1) * .95).toFixed(3)
      f.node.style.transform = 'translate(-50%,-50%) translate3d(' + (f[2] * (1.25 - .25 * inn) + 14 * Math.sin(t * .5 + f.w)).toFixed(1) + 'px,' + (f[3] + 12 * Math.cos(t * .45 + f.w) + out * 130).toFixed(1) + 'px,' + (f[4] + drift - 500 * (1 - inn)).toFixed(1) + 'px) rotateY(' + (12 * Math.sin(t * .24 + f.w)).toFixed(2) + 'deg) rotateZ(' + (3.5 * Math.sin(t * .3 + f.w * 2) + out * 9).toFixed(2) + 'deg)'
      f.node.style.filter = 'blur(' + (out * 14 + (f[4] < -300 ? 2.2 : 0)).toFixed(1) + 'px)'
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
    var k = smooth((s - 4.2) / 1.9), v = Math.round(mix(10, 2, k))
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
    var s = t - S.s8.start, trail = (s - 5.9) / 1.25 // 後半: 作業 → 画面 → 課題 → タスクの順にたどる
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
    net(t); frags(t); work(t); linked(t); ai(t); next(t)
  }
  var q = /[?&]t=([\d.]+)/.exec(location.search)
  if (q) window.seek(parseFloat(q[1]))
  else if (!navigator.webdriver) { var zero = performance.now(); (function loop() { window.seek(((performance.now() - zero) / 1000) % T.total); requestAnimationFrame(loop) })() }
})()
