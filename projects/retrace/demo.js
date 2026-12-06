// Retrace landing demo: an in-browser search over a small synthetic corpus of turns.
// Same shape as the real index: tokenize, AND over terms (OR fallback), BM25-ish scoring,
// field weights query 1.5 / answer 1.0 / action 0.8, outcome multiplier. Nothing is fetched.
(function () {
  'use strict';

  var CORPUS = [
    t('claude','apollo_load','2026-07-21T14:02:00Z','ok',
      'COPY into stg_offers fails with "Invalid digit, Value \'%\'" on the pct column, fix it',
      [a('bash','psql -c "select * from stl_load_errors order by starttime desc limit 1"','ok'),
       a('edit','sql/01_setup.sql','pct DECIMAL(5,2) -> pct_raw VARCHAR(16)','ok'),
       a('bash','psql -f sql/01_setup.sql','ok')],
      "The file has '12.5%' in pct; COPY can't cast that into DECIMAL. Landed it in pct_raw VARCHAR(16) and cast with REPLACE(pct_raw,'%','') in the load proc. Reload succeeded."),
    t('claude','payments','2026-05-14T09:31:00Z','ok',
      'prepared statement errors behind pgbouncer, again',
      [a('bash','go test ./internal/db/... -run Pool','failed'),
       a('edit','go.mod','github.com/jackc/pgx/v5 v5.5.0 -> v5.4.3','ok'),
       a('bash','go test ./internal/db/...','ok')],
      'pgx 5.5 changed prepared-statement caching and pgbouncer in transaction mode cannot hold those across connections. Pinned pgx 5.4.3; revisit when pgbouncer 1.24 lands protocol support.'),
    t('codex','web','2026-06-02T17:10:00Z','ok',
      'login loop after refresh token rotation in the local callback flow',
      [a('edit','src/auth/cookie.ts','sameSite: "Strict" -> sameSite: "Lax"','ok'),
       a('bash','npm test -- auth','ok')],
      'The refresh cookie was SameSite=Strict, so the OAuth callback redirect dropped it. Lax is what the callback needs locally; production stays Strict behind the same origin.'),
    t('claude','api','2026-06-19T11:45:00Z','failed',
      'tests fail with jwt kid mismatch after rotateKey',
      [a('edit','internal/jwks/cache.go','return cached -> return c.reload(ctx)','ok'),
       a('bash','go test ./internal/jwks/','failed')],
      'Reloading the JWKS cache after rotateKey fixes the kid lookup, but the clock-skew test still fails; the test fixture issues tokens 30s in the future. Left open.'),
    t('claude','api','2026-06-19T13:05:00Z','ok',
      'fix the clock skew test from the jwt kid work',
      [a('edit','internal/jwks/verify.go','leeway: 0 -> leeway: 60 * time.Second','ok'),
       a('bash','go test ./internal/jwks/','ok')],
      'Added 60s leeway to token validation. The fixture was not wrong; real clients drift too. All jwks tests pass.'),
    t('cursor','infra','2026-04-08T08:20:00Z','ok',
      'terraform plan says the s3 bucket policy will be replaced every run',
      [a('edit','modules/bucket/policy.tf','jsonencode(...) -> data.aws_iam_policy_document.bucket.json','ok'),
       a('bash','terraform plan','ok')],
      'jsonencode reorders keys so the diff never settles. Switched to aws_iam_policy_document, which normalizes. Plan is clean.'),
    t('claude','etl','2026-08-03T16:40:00Z','ok',
      'CALL load_all_workflows fails: procedure does not exist, but I just created it',
      [a('bash','psql -f 01_setup.sql && psql -c "CALL tnsbi_ddl.load_all_workflows()"','failed'),
       a('bash','psql -c "CALL tnsbi_ddl.load_all_workflows()"','ok')],
      'CREATE PROCEDURE and CALL were in one transaction; Redshift will not call a proc created in the same transaction. Create it once, then CALL in its own statement.'),
    t('codex','web','2026-07-30T10:12:00Z','failed',
      'vite build fails: top-level await not available in target',
      [a('edit','vite.config.ts','target: "es2019" -> target: "es2022"','ok'),
       a('bash','npm run build','failed')],
      'Raised the build target, but the legacy plugin pins its own target and still rejects it. Needs the plugin removed or configured; stopped here.'),
    t('claude','atlas','2026-08-22T21:03:00Z','ok',
      'three.js mesh looks inside-out after loading the CBCT export',
      [a('edit','src/load/mesh.js','geometry.computeVertexNormals() -> geometry.scale(-1,1,1); computeVertexNormals()','ok'),
       a('bash','npm run dev','ok')],
      'The export is in a left-handed coordinate system, so the winding was flipped. Mirroring X before computing normals fixes it; side: DoubleSide was hiding the real bug.'),
    t('claude','etl','2026-09-02T12:30:00Z','ok',
      'ETL manager timestamps look 12 hours off from what I see in Seattle',
      [a('bash','psql -c "show timezone"','ok')],
      'The ETL Manager UI renders in IST, not GMT. Seattle is IST minus 12.5 hours. Nothing is wrong with the data; the display zone is fixed.'),
    t('cursor','web','2026-05-27T15:55:00Z','interrupted',
      'why is the docker build taking 9 minutes',
      [a('bash','docker build --progress=plain .','interrupted')],
      'Started the build with plain progress to find the slow layer; interrupted before it finished.'),
    t('codex','web','2026-05-28T09:05:00Z','ok',
      'docker build still 9 minutes, find the slow layer',
      [a('edit','.dockerignore','+ node_modules\\n+ .git','ok'),
       a('bash','docker build .','ok')],
      'The build context was 1.4 GB because node_modules and .git were being sent to the daemon. Ignoring them took the build to 50 seconds.'),
    t('claude','apollo_load','2026-08-11T18:15:00Z','ok',
      'one failed COPY rolls back all 170 loads, I want the rest to continue',
      [a('edit','sql/01_setup.sql','-- per row\\n -> BEGIN ... EXCEPTION WHEN OTHERS THEN INSERT INTO load_errors ...; END;','ok'),
       a('bash','psql -c "CALL tnsbi_ddl.load_all_workflows()"','ok')],
      'Plain multi-statement SQL has no continue-on-failure. Moved the loop into the procedure with a per-row BEGIN/EXCEPTION block that records the failure and moves on. 168 loaded, 2 logged.'),
    t('claude','sentinel','2026-07-09T07:48:00Z','ok',
      'bedrock refuses to rate the dark content scenario, returns a safety message',
      [a('edit','prompts/system.md','You are a helpful assistant -> You are a decision-support tool for professional content moderators...','ok'),
       a('bash','python smoke.py --territory AU','ok')],
      'Framing the role as a moderator decision-support tool, with the policy matrix in context, removes the refusal. AU battery 5/5. Smoke-test this early on every new territory.')
  ];

  function t(agent, project, when, outcome, query, actions, answer) {
    return { agent: agent, project: project, when: new Date(when), outcome: outcome,
             query: query, actions: actions, answer: answer,
             id: hash(agent + project + when).slice(0, 12) };
  }
  function a(kind, target, detailOrStatus, status) {
    if (status === undefined) { status = detailOrStatus; detailOrStatus = ''; }
    return { kind: kind, target: target, detail: detailOrStatus, status: status };
  }
  function hash(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
    return (h.toString(16) + hash2(s)).slice(0, 12); }
  function hash2(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(16); }

  var STOP = { the:1, a:1, an:1, is:1, it:1, in:1, on:1, of:1, to:1, and:1, with:1, for:1, my:1, i:1, why:1, how:1, do:1, we:1, again:1, after:1, still:1 };
  function tokens(s) {
    var out = [], seen = {};
    (s.toLowerCase().match(/[\p{L}\p{N}_.\-%]+/gu) || []).forEach(function (w) {
      w = w.replace(/^[._\-]+|[._\-]+$/g, '');
      if (w.length < 2 || STOP[w]) return;
      push(w);
      w.split(/[._\-]+/).forEach(function (p) { if (p.length >= 2 && !STOP[p]) push(p); });
    });
    function push(w) { if (!seen[w]) { seen[w] = 1; out.push(w); } }
    return out;
  }

  // Build per-turn field token lists and document frequencies once.
  var DOCS = CORPUS.map(function (turn) {
    var act = turn.actions.filter(function (x) { return x.kind !== 'read' && x.kind !== 'search'; })
      .map(function (x) { return x.target + ' ' + x.detail; }).join(' ');
    var f = { q: tokens(turn.query), a: tokens(turn.answer), c: tokens(act) };
    f.len = f.q.length + f.a.length + f.c.length;
    return f;
  });
  var DF = {}, AVG = 0;
  DOCS.forEach(function (d) { AVG += d.len; var seen = {};
    [].concat(d.q, d.a, d.c).forEach(function (w) { if (!seen[w]) { seen[w] = 1; DF[w] = (DF[w] || 0) + 1; } }); });
  AVG /= DOCS.length;
  var N = DOCS.length, K1 = 1.2, B = 0.75;
  var W = { q: 1.5, a: 1.0, c: 0.8 };
  var OUT = { ok: 1.0, unknown: 0.9, interrupted: 0.8, failed: 0.7 };

  function score(i, terms) {
    var d = DOCS[i], s = 0, matched = 0;
    terms.forEach(function (w) {
      var hit = false;
      ['q', 'a', 'c'].forEach(function (f) {
        var tf = d[f].indexOf(w) >= 0 ? 1 : 0;
        if (!tf) return;
        hit = true;
        var idf = Math.log(1 + (N - DF[w] + 0.5) / (DF[w] + 0.5));
        s += W[f] * idf * (tf * (K1 + 1)) / (tf + K1 * (1 - B + B * d.len / AVG));
      });
      if (hit) matched++;
    });
    if (!matched) return null;
    var ageDays = (Date.now() - CORPUS[i].when) / 864e5;
    s *= 0.5 + 0.5 / (1 + ageDays / 30);
    s *= OUT[CORPUS[i].outcome] || 0.9;
    return { i: i, s: s, matched: matched };
  }

  function search(q) {
    var terms = tokens(q);
    if (!terms.length) return { hits: [], terms: terms, tier: 'exact' };
    var all = [];
    for (var i = 0; i < N; i++) { var r = score(i, terms); if (r) all.push(r); }
    var strict = all.filter(function (r) { return r.matched === terms.length; });
    // Full matches first. Partial matches are appended only when there are fewer than
    // three full ones, and the note below the list says so.
    var hits = strict.length >= 3 ? strict : all;
    var tier = strict.length ? 'exact' : 'relaxed';
    hits.sort(function (x, y) { return y.matched - x.matched || y.s - x.s || CORPUS[y.i].when - CORPUS[x.i].when; });
    hits = hits.slice(0, 5);
    var partial = hits.some(function (r) { return r.matched < terms.length; });
    return { hits: hits, terms: terms, tier: tier, partial: partial };
  }

  var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function when(d) { return MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hl(s, terms) {
    var e = esc(s);
    if (!terms.length) return e;
    var re = new RegExp('(' + terms.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\\-]/g, '\\$&'); }).join('|') + ')', 'gi');
    return e.replace(re, '<mark>$1</mark>');
  }
  function cls(o) { return o === 'ok' ? 'ok' : o === 'failed' || o === 'interrupted' ? 'fail' : 'dim'; }
  function clip(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  function render(res) {
    var box = document.getElementById('results');
    if (!res.terms.length) { box.innerHTML = '<div class="empty">Type something you solved once: <em>pgbouncer</em>, <em>invalid digit</em>, <em>docker build slow</em>, <em>jwt</em>.</div>'; return; }
    if (!res.hits.length) { box.innerHTML = '<div class="empty">No turn mentions that. In the real thing this is where you would learn it is genuinely new.</div>'; return; }
    box.innerHTML = res.hits.map(function (r) {
      var turn = CORPUS[r.i];
      var acts = turn.actions.slice().sort(function (x, y) {
        return rank(y) - rank(x); function rank(z) { return (z.kind === 'edit' ? 2 : 0) + (z.status !== 'ok' ? 1 : 0); }
      }).slice(0, 3);
      var did = acts.map(function (x, k) {
        var line = (k ? '        ' : '<span class="lbl">did:</span>    ') + '<span class="k">' + pad6(x.kind) + '</span> ' + hl(x.target, res.terms) +
          (x.detail ? '   ' + hl(clip(x.detail, 70), res.terms) : '') + '   <span class="' + cls(x.status) + '">' + x.status + '</span>';
        return '<div>' + line + '</div>';
      }).join('');
      return '<div class="block">' +
        '<div class="bhead">[' + turn.agent + '] ' + esc(turn.project) + ' · ' + when(turn.when) + ' · <span class="' + cls(turn.outcome) + '">' + turn.outcome + '</span> · ' +
          turn.actions.length + ' action' + (turn.actions.length === 1 ? '' : 's') + ' · ' + turn.id + '</div>' +
        '<div><span class="lbl">asked:</span>  ' + hl(turn.query, res.terms) + '</div>' + did +
        '<div><span class="lbl">answer:</span> ' + hl(clip(turn.answer, 240), res.terms) + '</div>' +
        '</div>';
    }).join('') + (res.partial ? '<div class="empty">' + (res.tier === 'relaxed' ? 'No turn matched every word; ' : 'Fewer than three turns matched every word; ') + 'partial matches are listed after the full ones.</div>' : '');
  }
  function pad6(s) { while (s.length < 5) s += ' '; return s; }

  var input = document.getElementById('q');
  var timer;
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { render(search(input.value)); }, 60); });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement !== input && !/input|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault(); input.focus(); input.scrollIntoView({ block: 'center' });
    }
  });
  render(search(''));

  Array.prototype.forEach.call(document.querySelectorAll('.copy'), function (b) {
    b.addEventListener('click', function () {
      var txt = b.getAttribute('data-copy');
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () {
        b.textContent = 'copied'; b.classList.add('done');
        setTimeout(function () { b.textContent = 'copy'; b.classList.remove('done'); }, 1400);
      }, function () { b.textContent = 'select & copy'; });
    });
  });
})();
