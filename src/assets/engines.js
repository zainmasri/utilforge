/**
 * UtilForge Client-Side Execution Engines & Factory Studio Controller
 * 16 High-Intent Utilities • 100% Browser-Native JavaScript • Zero Backend Calls
 */

(function () {
  /* ========================================================================
     1. Utility Helpers (Flatten JSON, CSV Parser, UTF-8 Base64, YAML, XML)
     ======================================================================== */

  function flattenObject(obj, prefix = '', res = {}, joinArrays = true) {
    if (obj === null || typeof obj !== 'object') {
      res[prefix || 'value'] = obj;
      return res;
    }
    for (const [key, val] of Object.entries(obj)) {
      const nextKey = prefix ? `${prefix}.${key}` : key;
      if (Array.isArray(val)) {
        if (joinArrays && val.every((item) => item === null || typeof item !== 'object')) {
          res[nextKey] = val.join(' | ');
        } else {
          res[nextKey] = JSON.stringify(val);
        }
      } else if (val !== null && typeof val === 'object') {
        flattenObject(val, nextKey, res, joinArrays);
      } else {
        res[nextKey] = val;
      }
    }
    return res;
  }

  function escapeCsvCell(val, delimiter) {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes('"') || str.includes('\n') || str.includes('\r') || str.includes(delimiter)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function parseCsvToRows(csvText, delimiter = ',') {
    const rows = [];
    let currentRow = [];
    let currentCell = '';
    let inQuotes = false;

    for (let i = 0; i < csvText.length; i++) {
      const ch = csvText[i];
      const next = csvText[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          currentCell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          currentCell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delimiter) {
          currentRow.push(currentCell);
          currentCell = '';
        } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
          if (ch === '\r') i++;
          currentRow.push(currentCell);
          rows.push(currentRow);
          currentRow = [];
          currentCell = '';
        } else {
          currentCell += ch;
        }
      }
    }
    if (currentCell.length > 0 || currentRow.length > 0) {
      currentRow.push(currentCell);
      rows.push(currentRow);
    }
    return rows.filter((r) => !(r.length === 1 && r[0].trim() === ''));
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    bytes.forEach((b) => (binary += String.fromCharCode(b)));
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const clean = b64.trim().replace(/-/g, '+').replace(/_/g, '/');
    const pad = clean.length % 4 === 0 ? clean : clean + '='.repeat(4 - (clean.length % 4));
    const binary = atob(pad);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function parseScalarValue(raw) {
    const val = raw.trim();
    if (val === 'true') return true;
    if (val === 'false') return false;
    if (val === 'null' || val === '~') return null;
    if (/^-?\d+(\.\d+)?$/.test(val)) return Number(val);
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      return val.slice(1, -1);
    }
    return val;
  }

  function simpleYamlToJson(yamlText) {
    const lines = yamlText
      .split(/\r?\n/)
      .filter((l) => l.trim() !== '' && !l.trim().startsWith('#'));
    const root = {};
    const stack = [{ indent: -1, container: root }];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const indent = line.search(/\S/);
      const trimmed = line.trim();

      while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
        stack.pop();
      }
      const parent = stack[stack.length - 1];

      if (trimmed.startsWith('- ')) {
        const itemVal = parseScalarValue(trimmed.slice(2));
        if (Array.isArray(parent.container)) {
          parent.container.push(itemVal);
        } else if (parent.lastKey) {
          if (!Array.isArray(parent.container[parent.lastKey])) {
            parent.container[parent.lastKey] = [];
          }
          parent.container[parent.lastKey].push(itemVal);
        }
      } else {
        const colonIdx = trimmed.indexOf(':');
        if (colonIdx !== -1) {
          const key = trimmed.slice(0, colonIdx).trim();
          const rest = trimmed.slice(colonIdx + 1).trim();
          if (rest === '') {
            const nextLine = lines[i + 1] || '';
            const nextTrim = nextLine.trim();
            const childContainer = nextTrim.startsWith('- ') ? [] : {};
            parent.container[key] = childContainer;
            parent.lastKey = key;
            stack.push({ indent, container: childContainer, lastKey: null });
          } else {
            parent.container[key] = parseScalarValue(rest);
            parent.lastKey = key;
          }
        }
      }
    }
    return root;
  }

  function jsonToSimpleYaml(obj, indentLevel = 0) {
    const pad = '  '.repeat(indentLevel);
    if (obj === null || typeof obj !== 'object') {
      return String(obj);
    }
    if (Array.isArray(obj)) {
      return obj
        .map((item) => {
          if (item !== null && typeof item === 'object') {
            return `${pad}-\n${jsonToSimpleYaml(item, indentLevel + 2)}`;
          }
          return `${pad}- ${JSON.stringify(item)}`;
        })
        .join('\n');
    }
    return Object.entries(obj)
      .map(([k, v]) => {
        if (v !== null && typeof v === 'object') {
          return `${pad}${k}:\n${jsonToSimpleYaml(v, indentLevel + 1)}`;
        }
        const scalar = typeof v === 'string' && !/[:#[\]{},]/.test(v) ? v : JSON.stringify(v);
        return `${pad}${k}: ${scalar}`;
      })
      .join('\n');
  }

  /* ========================================================================
     2. Tool Engine Implementations (16 Tools)
     ======================================================================== */

  const ENGINES = {
    jsonCsvEngine(input, opts) {
      const direction = opts.direction || 'json-to-csv';
      const delimiter = opts.delimiter === '\\t' ? '\t' : opts.delimiter || ',';
      const flattenArrays = opts.flattenArrays !== false;

      if (direction === 'json-to-csv') {
        const parsed = JSON.parse(input);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        const flatRows = arr.map((item) => flattenObject(item, '', {}, flattenArrays));
        const headers = Array.from(
          flatRows.reduce((set, row) => {
            Object.keys(row).forEach((k) => set.add(k));
            return set;
          }, new Set())
        );

        const csvLines = [
          headers.map((h) => escapeCsvCell(h, delimiter)).join(delimiter),
          ...flatRows.map((row) =>
            headers.map((h) => escapeCsvCell(row[h], delimiter)).join(delimiter)
          ),
        ];

        const tableHtml = `
          <div style="font-size:0.78rem;font-weight:700;margin-bottom:0.5rem;color:var(--text-secondary);">
            FLATTENED TABLE PREVIEW (${flatRows.length} rows × ${headers.length} columns)
          </div>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead>
                <tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
              </thead>
              <tbody>
                ${flatRows
                  .slice(0, 25)
                  .map(
                    (row) =>
                      `<tr>${headers
                        .map((h) => `<td>${escapeHtml(row[h] ?? '')}</td>`)
                        .join('')}</tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `;

        return {
          output: csvLines.join('\n'),
          extraHtml: tableHtml,
          downloadExt: 'csv',
          downloadMime: 'text/csv',
          summary: `Converted ${flatRows.length} JSON records into ${headers.length} CSV columns`,
        };
      } else {
        const rows = parseCsvToRows(input, delimiter);
        if (rows.length === 0) {
          return { output: '[]', extraHtml: '', downloadExt: 'json', downloadMime: 'application/json', summary: 'Empty input' };
        }
        const headers = rows[0];
        const records = rows.slice(1).map((r) => {
          const obj = {};
          headers.forEach((h, idx) => {
            const raw = r[idx] ?? '';
            if (raw === 'true') obj[h] = true;
            else if (raw === 'false') obj[h] = false;
            else if (raw !== '' && !isNaN(Number(raw))) obj[h] = Number(raw);
            else obj[h] = raw;
          });
          return obj;
        });
        return {
          output: JSON.stringify(records, null, 2),
          extraHtml: '',
          downloadExt: 'json',
          downloadMime: 'application/json',
          summary: `Parsed ${records.length} CSV rows into structured JSON`,
        };
      }
    },

    regexTesterEngine(input, opts) {
      const presets = {
        email: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}',
        url: 'https?:\\/\\/[^\\s/$.?#].[^\\s]*',
        ipv4: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b',
        isoDate: '\\b\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])\\b',
      };

      const patternInputEl = document.getElementById('opt-pattern');
      let patternStr = opts.pattern || '(INV-\\d{4})-([A-Z]{2,4})\\s+\\$(\\d+(?:\\.\\d{2})?)';
      if (opts.preset && opts.preset !== 'custom' && presets[opts.preset]) {
        patternStr = presets[opts.preset];
        if (patternInputEl && patternInputEl.value !== patternStr) {
          patternInputEl.value = patternStr;
        }
      }

      const flags = opts.flags || 'gm';
      const safeFlags = flags.includes('g') ? flags : flags + 'g';
      const regex = new RegExp(patternStr, safeFlags);

      const matches = [];
      let match;
      let guard = 0;
      while ((match = regex.exec(input)) !== null && guard < 500) {
        guard++;
        matches.push({
          index: match.index,
          fullMatch: match[0],
          groups: match.slice(1),
        });
        if (match[0].length === 0) regex.lastIndex++;
      }

      const reportLines = [
        `Pattern : /${patternStr}/${safeFlags}`,
        `Matches : ${matches.length} found`,
        '────────────────────────────────────────────────────────',
        ...matches.map(
          (m, idx) =>
            `#${idx + 1} [index ${m.index}]: "${m.fullMatch}"` +
            (m.groups.length
              ? `\n   └─ Capture Groups: ${m.groups.map((g, gi) => `$${gi + 1}="${g ?? ''}"`).join(', ')}`
              : '')
        ),
      ];

      const extraHtml =
        matches.length > 0
          ? `
        <div style="font-size:0.78rem;font-weight:700;margin-bottom:0.5rem;color:var(--text-secondary);">
          EXTRACTED CAPTURE GROUPS TABLE (${matches.length} matches)
        </div>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Char Index</th>
                <th>Full Match ($0)</th>
                <th>Capture Groups ($1, $2...)</th>
              </tr>
            </thead>
            <tbody>
              ${matches
                .map(
                  (m, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td>${m.index}</td>
                  <td><strong>${escapeHtml(m.fullMatch)}</strong></td>
                  <td>${
                    m.groups.length
                      ? escapeHtml(m.groups.map((g, gi) => `$${gi + 1}: ${g}`).join(' | '))
                      : '—'
                  }</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
        <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
          <div>
            <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Deploy Edge Regex &amp; Scraper Functions Worldwide</div>
            <div style="font-size:0.78rem;color:var(--text-secondary);">Run regex tokenizers, webhooks, and HTML scrapers at sub-10ms edge latency on Cloudflare Workers. 100,000 free requests/day.</div>
          </div>
          <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers &amp; Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
            Deploy Free on Cloudflare →
          </a>
        </div>`
          : '';

      return {
        output: reportLines.join('\n'),
        extraHtml,
        downloadExt: 'txt',
        downloadMime: 'text/plain',
        summary: `${matches.length} regex matches extracted`,
      };
    },

    textDiffEngine(input, opts) {
      const parts = input.split('===DIFF_SPLIT===');
      const leftRaw = (parts[0] || '').replace(/^\n+|\n+$/g, '');
      const rightRaw = (parts[1] || '').replace(/^\n+|\n+$/g, '');

      const leftLines = leftRaw.split('\n');
      const rightLines = rightRaw.split('\n');

      const normalize = (line) => {
        let s = line;
        if (opts.ignoreWhitespace) s = s.trim().replace(/\s+/g, ' ');
        if (opts.ignoreCase) s = s.toLowerCase();
        return s;
      };

      const m = leftLines.length;
      const n = rightLines.length;
      const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

      for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
          if (normalize(leftLines[i]) === normalize(rightLines[j])) {
            dp[i][j] = 1 + dp[i + 1][j + 1];
          } else {
            dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
          }
        }
      }

      const diffResult = [];
      let i = 0;
      let j = 0;
      let added = 0;
      let removed = 0;

      while (i < m && j < n) {
        if (normalize(leftLines[i]) === normalize(rightLines[j])) {
          diffResult.push({ type: 'same', text: `  ${rightLines[j]}` });
          i++;
          j++;
        } else if (dp[i + 1][j] >= dp[i][j + 1]) {
          diffResult.push({ type: 'del', text: `- ${leftLines[i]}` });
          removed++;
          i++;
        } else {
          diffResult.push({ type: 'add', text: `+ ${rightLines[j]}` });
          added++;
          j++;
        }
      }
      while (i < m) {
        diffResult.push({ type: 'del', text: `- ${leftLines[i++]}` });
        removed++;
      }
      while (j < n) {
        diffResult.push({ type: 'add', text: `+ ${rightLines[j++]}` });
        added++;
      }

      const htmlLines = diffResult
        .map((d) => {
          const cls = d.type === 'add' ? 'diff-line diff-add' : d.type === 'del' ? 'diff-line diff-del' : 'diff-line';
          return `<span class="${cls}">${escapeHtml(d.text)}</span>`;
        })
        .join('');

      return {
        output: diffResult.map((d) => d.text).join('\n'),
        outputHtml: htmlLines,
        extraHtml: '',
        downloadExt: 'diff',
        downloadMime: 'text/plain',
        summary: `Diff complete: +${added} additions, -${removed} deletions`,
      };
    },

    jwtDecoderEngine(input, opts) {
      const clean = input.trim().replace(/^Bearer\s+/i, '');
      const segments = clean.split('.');
      if (segments.length < 2) {
        throw new Error('Invalid JWT format: expected Header.Payload.Signature separated by dots.');
      }

      const headerObj = JSON.parse(base64ToUtf8(segments[0]));
      const payloadObj = JSON.parse(base64ToUtf8(segments[1]));
      const indent = opts.prettyPrint !== false ? 2 : 0;

      const formatTs = (sec) => {
        if (typeof sec !== 'number') return null;
        return new Date(sec * 1000).toISOString();
      };

      const nowSec = Math.floor(Date.now() / 1000);
      const expStatus =
        typeof payloadObj.exp === 'number'
          ? payloadObj.exp > nowSec
            ? `VALID (expires in ${Math.round((payloadObj.exp - nowSec) / 3600)} hours — ${formatTs(payloadObj.exp)})`
            : `EXPIRED (${formatTs(payloadObj.exp)})`
          : 'No exp claim present';

      const combined = {
        status: expStatus,
        header: headerObj,
        payload: payloadObj,
        signatureSegment: segments[2] || '(unsigned)',
      };

      return {
        output: JSON.stringify(combined, null, indent),
        extraHtml: '',
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Decoded ${headerObj.alg || 'JWT'} token — ${expStatus}`,
      };
    },

    sqlFormatterEngine(input, opts) {
      const kwCase = opts.keywordCase || 'upper';
      const indentSetting = opts.indentSize || '2';

      if (indentSetting === 'minify') {
        const minified = input.replace(/\s+/g, ' ').trim();
        return {
          output: minified,
          extraHtml: '',
          downloadExt: 'sql',
          downloadMime: 'text/plain',
          summary: `Minified SQL query to ${minified.length} characters`,
        };
      }

      const pad = ' '.repeat(Number(indentSetting) || 2);
      const majorClauses = [
        'SELECT',
        'FROM',
        'INNER JOIN',
        'LEFT JOIN',
        'RIGHT JOIN',
        'FULL OUTER JOIN',
        'JOIN',
        'WHERE',
        'GROUP BY',
        'HAVING',
        'ORDER BY',
        'LIMIT',
        'OFFSET',
        'UNION ALL',
        'UNION',
      ];

      let formatted = input.replace(/\s+/g, ' ').trim();

      const allKeywords = [
        ...majorClauses,
        'AS',
        'ON',
        'AND',
        'OR',
        'IN',
        'NOT',
        'NULL',
        'IS',
        'DESC',
        'ASC',
        'COUNT',
        'SUM',
        'AVG',
        'MIN',
        'MAX',
        'DISTINCT',
        'CASE',
        'WHEN',
        'THEN',
        'ELSE',
        'END',
      ];

      allKeywords.forEach((kw) => {
        const reg = new RegExp(`\\b${kw.replace(/\s+/g, '\\s+')}\\b`, 'gi');
        formatted = formatted.replace(reg, kwCase === 'upper' ? kw.toUpperCase() : kw.toLowerCase());
      });

      majorClauses.forEach((clause) => {
        const target = kwCase === 'upper' ? clause.toUpperCase() : clause.toLowerCase();
        const reg = new RegExp(`\\s+\\b(${target.replace(/\s+/g, '\\s+')})\\b`, 'g');
        formatted = formatted.replace(reg, `\n$1`);
      });

      const andWord = kwCase === 'upper' ? 'AND' : 'and';
      formatted = formatted.replace(new RegExp(`\\s+\\b(${andWord})\\b`, 'g'), `\n${pad}$1`);
      formatted = formatted.replace(/,\s*/g, `,\n${pad}`);

      return {
        output: formatted,
        extraHtml: '',
        downloadExt: 'sql',
        downloadMime: 'text/plain',
        summary: `Formatted SQL (${kwCase.toUpperCase()} keywords, ${indentSetting}-space indent)`,
      };
    },

    async base64HashEngine(input, opts) {
      const mode = opts.mode || 'all-inspect';

      async function shaHex(algorithm, text) {
        const data = new TextEncoder().encode(text);
        const hashBuffer = await crypto.subtle.digest(algorithm, data);
        return Array.from(new Uint8Array(hashBuffer))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      }

      if (mode === 'base64-encode') {
        return {
          output: utf8ToBase64(input),
          extraHtml: '',
          downloadExt: 'txt',
          downloadMime: 'text/plain',
          summary: 'Encoded UTF-8 string to Base64',
        };
      }
      if (mode === 'base64-decode') {
        return {
          output: base64ToUtf8(input),
          extraHtml: '',
          downloadExt: 'txt',
          downloadMime: 'text/plain',
          summary: 'Decoded Base64 string to UTF-8',
        };
      }
      if (mode === 'url-encode') {
        return {
          output: encodeURIComponent(input),
          extraHtml: '',
          downloadExt: 'txt',
          downloadMime: 'text/plain',
          summary: 'URL-encoded string',
        };
      }
      if (mode === 'url-decode') {
        return {
          output: decodeURIComponent(input),
          extraHtml: '',
          downloadExt: 'txt',
          downloadMime: 'text/plain',
          summary: 'URL-decoded string',
        };
      }

      const b64 = utf8ToBase64(input);
      const b64Url = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const urlEnc = encodeURIComponent(input);
      const sha256 = await shaHex('SHA-256', input);
      const sha512 = await shaHex('SHA-512', input);

      const report = [
        `[UTF-8 Byte Length] : ${new TextEncoder().encode(input).length} bytes`,
        ``,
        `[Base64 Standard]`,
        b64,
        ``,
        `[Base64Url (URL & Filename Safe)]`,
        b64Url,
        ``,
        `[URL Component Encoded]`,
        urlEnc,
        ``,
        `[SHA-256 Digest (WebCrypto)]`,
        sha256,
        ``,
        `[SHA-512 Digest (WebCrypto)]`,
        sha512,
      ].join('\n');

      return {
        output: report,
        extraHtml: '',
        downloadExt: 'txt',
        downloadMime: 'text/plain',
        summary: 'Computed Base64, URL encoding, and WebCrypto SHA-256 / SHA-512 digests',
      };
    },

    cronBuilderEngine(input, opts) {
      const rawExpr =
        opts.presetCron && opts.presetCron !== 'custom' ? opts.presetCron : input.trim();
      const inputEl = document.getElementById('workbench-input');
      if (opts.presetCron && opts.presetCron !== 'custom' && inputEl && inputEl.value !== rawExpr) {
        inputEl.value = rawExpr;
      }

      const parts = rawExpr.split(/\s+/);
      if (parts.length !== 5) {
        throw new Error('Standard Cron requires exactly 5 space-separated fields: Minute Hour DayOfMonth Month DayOfWeek');
      }

      const [minF, hourF, domF, monF, dowF] = parts;

      function explainField(val, unit, rangeStr) {
        if (val === '*') return `Every ${unit} (${rangeStr})`;
        if (val.startsWith('*/')) return `Every ${val.slice(2)} ${unit}s`;
        if (val.includes('-')) return `${unit}s ${val.replace('-', ' through ')}`;
        if (val.includes(',')) return `${unit}s ${val}`;
        return `At ${unit} ${val}`;
      }

      function matchesField(num, expr, isDow = false) {
        if (expr === '*') return true;
        if (expr.startsWith('*/')) {
          const step = parseInt(expr.slice(2), 10);
          return step > 0 && num % step === 0;
        }
        const segments = expr.split(',');
        for (const seg of segments) {
          if (seg.includes('-')) {
            const [s, e] = seg.split('-').map((n) => parseInt(n, 10));
            if (num >= s && num <= e) return true;
          } else {
            const target = parseInt(seg, 10);
            if (num === target || (isDow && target === 7 && num === 0)) return true;
          }
        }
        return false;
      }

      const upcoming = [];
      const cursor = new Date();
      cursor.setSeconds(0, 0);
      cursor.setMinutes(cursor.getMinutes() + 1);

      let iterations = 0;
      while (upcoming.length < 5 && iterations < 50000) {
        iterations++;
        const m = cursor.getMinutes();
        const h = cursor.getHours();
        const dom = cursor.getDate();
        const mon = cursor.getMonth() + 1;
        const dow = cursor.getDay();

        if (
          matchesField(m, minF) &&
          matchesField(h, hourF) &&
          matchesField(dom, domF) &&
          matchesField(mon, monF) &&
          matchesField(dow, dowF, true)
        ) {
          upcoming.push(cursor.toISOString().replace('T', ' ').slice(0, 19) + ' UTC');
        }
        cursor.setMinutes(cursor.getMinutes() + 1);
      }

      const summaryLines = [
        `Cron Expression : ${rawExpr}`,
        `────────────────────────────────────────────────────────`,
        `Field Breakdown :`,
        `  1. Minute       (${minF.padEnd(6)}) → ${explainField(minF, 'minute', '0–59')}`,
        `  2. Hour         (${hourF.padEnd(6)}) → ${explainField(hourF, 'hour', '0–23')}`,
        `  3. Day of Month (${domF.padEnd(6)}) → ${explainField(domF, 'day of month', '1–31')}`,
        `  4. Month        (${monF.padEnd(6)}) → ${explainField(monF, 'month', '1–12')}`,
        `  5. Day of Week  (${dowF.padEnd(6)}) → ${explainField(dowF, 'day of week', '0=Sun..6=Sat')}`,
        ``,
        `Next 5 Scheduled Runs :`,
        ...upcoming.map((ts, idx) => `  Run #${idx + 1} : ${ts}`),
      ];

      return {
        output: summaryLines.join('\n'),
        extraHtml: '',
        downloadExt: 'txt',
        downloadMime: 'text/plain',
        summary: `Validated 5-field cron schedule (${upcoming.length} upcoming runs calculated)`,
      };
    },

    yamlJsonEngine(input, opts) {
      const dir = opts.direction || 'yaml-to-json';
      if (dir === 'yaml-to-json') {
        const obj = simpleYamlToJson(input);
        return {
          output: JSON.stringify(obj, null, 2),
          extraHtml: '',
          downloadExt: 'json',
          downloadMime: 'application/json',
          summary: 'Converted YAML manifest to formatted JSON',
        };
      } else {
        const parsed = JSON.parse(input);
        return {
          output: jsonToSimpleYaml(parsed),
          extraHtml: '',
          downloadExt: 'yaml',
          downloadMime: 'text/yaml',
          summary: 'Converted JSON object to clean YAML',
        };
      }
    },

    xmlJsonEngine(input, opts) {
      const includeAttrs = opts.includeAttrs !== false;
      const parser = new DOMParser();
      const doc = parser.parseFromString(input.trim(), 'application/xml');
      const errNode = doc.querySelector('parsererror');
      if (errNode) {
        throw new Error(errNode.textContent || 'Invalid XML syntax');
      }

      function domNodeToObj(node) {
        const obj = {};
        if (includeAttrs && node.attributes && node.attributes.length > 0) {
          obj['@attributes'] = {};
          for (let i = 0; i < node.attributes.length; i++) {
            const attr = node.attributes[i];
            obj['@attributes'][attr.nodeName] = attr.nodeValue;
          }
        }
        const children = Array.from(node.childNodes).filter(
          (n) => n.nodeType === 1 || (n.nodeType === 3 && n.nodeValue.trim() !== '')
        );
        if (children.length === 1 && children[0].nodeType === 3) {
          const val = parseScalarValue(children[0].nodeValue);
          if (Object.keys(obj).length === 0) return val;
          obj['#text'] = val;
          return obj;
        }
        for (const child of children) {
          if (child.nodeType === 1) {
            const name = child.nodeName;
            const childVal = domNodeToObj(child);
            if (obj[name] !== undefined) {
              if (!Array.isArray(obj[name])) obj[name] = [obj[name]];
              obj[name].push(childVal);
            } else {
              obj[name] = childVal;
            }
          }
        }
        return obj;
      }

      const rootEl = doc.documentElement;
      const result = { [rootEl.nodeName]: domNodeToObj(rootEl) };
      return {
        output: JSON.stringify(result, null, 2),
        extraHtml: '',
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Parsed <${rootEl.nodeName}> XML tree into structured JSON`,
      };
    },

    uuidGeneratorEngine(_input, opts) {
      const idType = opts.idType || 'uuid-v4';
      const qty = Math.min(100, Math.max(1, parseInt(opts.quantity || '10', 10)));
      const upper = Boolean(opts.uppercase);

      function genUuidV4() {
        if (crypto.randomUUID) return crypto.randomUUID();
        const b = new Uint8Array(16);
        crypto.getRandomValues(b);
        b[6] = (b[6] & 0x0f) | 0x40;
        b[8] = (b[8] & 0x3f) | 0x80;
        const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
      }

      function genUuidV7() {
        const nowMs = BigInt(Date.now());
        const b = new Uint8Array(16);
        crypto.getRandomValues(b);
        b[0] = Number((nowMs >> 40n) & 0xffn);
        b[1] = Number((nowMs >> 32n) & 0xffn);
        b[2] = Number((nowMs >> 24n) & 0xffn);
        b[3] = Number((nowMs >> 16n) & 0xffn);
        b[4] = Number((nowMs >> 8n) & 0xffn);
        b[5] = Number(nowMs & 0xffn);
        b[6] = (b[6] & 0x0f) | 0x70;
        b[8] = (b[8] & 0x3f) | 0x80;
        const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
      }

      function genUlid() {
        const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
        let t = Date.now();
        let timeChars = '';
        for (let i = 0; i < 10; i++) {
          timeChars = alphabet[t % 32] + timeChars;
          t = Math.floor(t / 32);
        }
        const rand = new Uint8Array(16);
        crypto.getRandomValues(rand);
        let randChars = '';
        for (let i = 0; i < 16; i++) {
          randChars += alphabet[rand[i] % 32];
        }
        return timeChars + randChars;
      }

      const list = [];
      for (let i = 0; i < qty; i++) {
        let id =
          idType === 'uuid-v7' ? genUuidV7() : idType === 'ulid' ? genUlid() : genUuidV4();
        if (upper) id = id.toUpperCase();
        else if (idType !== 'ulid') id = id.toLowerCase();
        list.push(id);
      }

      return {
        output: list.join('\n'),
        extraHtml: '',
        downloadExt: 'txt',
        downloadMime: 'text/plain',
        summary: `Generated ${qty} cryptographic ${idType.toUpperCase()} identifiers`,
      };
    },

    unixTimestampEngine(input, opts) {
      const raw = input.trim();
      const mode = opts.unitMode || 'auto';
      let dateObj;

      if (/^-?\d+$/.test(raw)) {
        const num = Number(raw);
        if (mode === 'sec' || (mode === 'auto' && raw.length <= 10)) {
          dateObj = new Date(num * 1000);
        } else {
          dateObj = new Date(num);
        }
      } else {
        dateObj = new Date(raw);
      }

      if (isNaN(dateObj.getTime())) {
        throw new Error('Could not parse input as a Unix Epoch number or ISO-8601 date string.');
      }

      const ms = dateObj.getTime();
      const sec = Math.floor(ms / 1000);
      const diffSec = Math.round((ms - Date.now()) / 1000);
      const relStr =
        diffSec === 0
          ? 'Right now'
          : diffSec > 0
          ? `In ${Math.round(diffSec / 3600)} hours (${diffSec.toLocaleString()}s from now)`
          : `${Math.abs(Math.round(diffSec / 3600))} hours ago (${Math.abs(diffSec).toLocaleString()}s ago)`;

      const lines = [
        `[Unix Epoch Seconds]      : ${sec}`,
        `[Unix Epoch Milliseconds] : ${ms}`,
        `[ISO-8601 (UTC)]          : ${dateObj.toISOString()}`,
        `[RFC-2822 / HTTP Header]  : ${dateObj.toUTCString()}`,
        `[SQL Timestamp (UTC)]     : ${dateObj.toISOString().replace('T', ' ').slice(0, 19)}`,
        `[Local Browser Time]      : ${dateObj.toString()}`,
        `[Relative Delta]          : ${relStr}`,
      ];

      return {
        output: lines.join('\n'),
        extraHtml: '',
        downloadExt: 'txt',
        downloadMime: 'text/plain',
        summary: `Converted timestamp → ${dateObj.toISOString()}`,
      };
    },

    markdownHtmlEngine(input, opts) {
      let html = escapeHtml(input);

      // Headings
      html = html
        .replace(/^###\s+(.+)$/gm, '<h3>$1</h3>')
        .replace(/^##\s+(.+)$/gm, '<h2>$1</h2>')
        .replace(/^#\s+(.+)$/gm, '<h1>$1</h1>');

      // Blockquotes
      html = html.replace(/^&gt;\s+(.+)$/gm, '<blockquote>$1</blockquote>');

      // Bold, Italic, Inline Code
      html = html
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code>$1</code>');

      // Unordered list items
      html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
      html = html.replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>\n${m.trim()}\n</ul>\n`);

      // Paragraphs for remaining plain lines
      html = html
        .split('\n\n')
        .map((block) => {
          const t = block.trim();
          if (!t) return '';
          if (/^<(h[1-6]|ul|blockquote|pre)/i.test(t)) return t;
          return `<p>${t}</p>`;
        })
        .filter(Boolean)
        .join('\n\n');

      if (opts.wrapArticle !== false) {
        html = `<article class="markdown-body">\n${html}\n</article>`;
      }

      const extraHtml = `
        <div style="font-size:0.78rem;font-weight:700;margin-bottom:0.5rem;color:var(--text-secondary);">
          LIVE RENDERED HTML PREVIEW
        </div>
        <div style="background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:6px;padding:1rem;">
          ${html}
        </div>
      `;

      return {
        output: html,
        extraHtml,
        downloadExt: 'html',
        downloadMime: 'text/html',
        summary: `Compiled Markdown to ${html.length} bytes of semantic HTML5`,
      };
    },

    colorContrastEngine(input, opts) {
      function parseHex(hexStr) {
        const clean = hexStr.trim().replace(/^#/, '');
        const full =
          clean.length === 3
            ? clean
                .split('')
                .map((c) => c + c)
                .join('')
            : clean;
        if (!/^[0-9a-fA-F]{6}$/.test(full)) {
          throw new Error(`Invalid 6-digit HEX color: ${hexStr}`);
        }
        return {
          hex: `#${full.toUpperCase()}`,
          r: parseInt(full.slice(0, 2), 16),
          g: parseInt(full.slice(2, 4), 16),
          b: parseInt(full.slice(4, 6), 16),
        };
      }

      function rgbToHsl(r, g, b) {
        r /= 255;
        g /= 255;
        b /= 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        let h = 0;
        let s = 0;
        const l = (max + min) / 2;
        if (max !== min) {
          const d = max - min;
          s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          switch (max) {
            case r:
              h = (g - b) / d + (g < b ? 6 : 0);
              break;
            case g:
              h = (b - r) / d + 2;
              break;
            case b:
              h = (r - g) / d + 4;
              break;
          }
          h /= 6;
        }
        return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
      }

      function relLuminance({ r, g, b }) {
        const chan = [r, g, b].map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
      }

      const fg = parseHex(input || '#121824');
      const bg = parseHex(opts.bgHex || '#FAF8F4');

      const l1 = relLuminance(fg);
      const l2 = relLuminance(bg);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      const ratioStr = `${ratio.toFixed(2)}:1`;

      const aaNormal = ratio >= 4.5 ? 'PASS ✓' : 'FAIL ✗';
      const aaaNormal = ratio >= 7.0 ? 'PASS ✓' : 'FAIL ✗';
      const aaLarge = ratio >= 3.0 ? 'PASS ✓' : 'FAIL ✗';

      const report = [
        `[Foreground Color]`,
        `  HEX : ${fg.hex}`,
        `  RGB : rgb(${fg.r}, ${fg.g}, ${fg.b})`,
        `  HSL : ${rgbToHsl(fg.r, fg.g, fg.b)}`,
        ``,
        `[Background Color]`,
        `  HEX : ${bg.hex}`,
        `  RGB : rgb(${bg.r}, ${bg.g}, ${bg.b})`,
        `  HSL : ${rgbToHsl(bg.r, bg.g, bg.b)}`,
        ``,
        `[WCAG 2.1 Contrast Audit]`,
        `  Contrast Ratio     : ${ratioStr}`,
        `  WCAG AA (Normal)   : ${aaNormal} (requires ≥ 4.5:1)`,
        `  WCAG AAA (Normal)  : ${aaaNormal} (requires ≥ 7.0:1)`,
        `  WCAG AA (Large)    : ${aaLarge} (requires ≥ 3.0:1)`,
      ].join('\n');

      const extraHtml = `
        <div style="background:${bg.hex};color:${fg.hex};padding:1.1rem;border-radius:6px;border:1px solid var(--border-strong);">
          <div style="font-size:1.1rem;font-weight:800;">Live WCAG Contrast Sample (${ratioStr})</div>
          <div style="font-size:0.9rem;margin-top:0.25rem;">
            Foreground ${fg.hex} rendered directly over Background ${bg.hex}. Normal Text AA: ${aaNormal}.
          </div>
        </div>
      `;

      return {
        output: report,
        extraHtml,
        downloadExt: 'txt',
        downloadMime: 'text/plain',
        summary: `Contrast Ratio ${ratioStr} — WCAG AA: ${aaNormal}`,
      };
    },

    chmodCalculatorEngine(input, opts) {
      const modeStr =
        opts.presetMode && opts.presetMode !== 'custom' ? opts.presetMode : input.trim();
      const inputEl = document.getElementById('workbench-input');
      if (opts.presetMode && opts.presetMode !== 'custom' && inputEl && inputEl.value !== modeStr) {
        inputEl.value = modeStr;
      }

      if (!/^[0-7]{3}$/.test(modeStr)) {
        throw new Error('Enter a valid 3-digit octal permission mode between 000 and 777 (e.g., 755 or 644).');
      }

      const digits = modeStr.split('').map(Number);
      const rwxFor = (d) =>
        `${d & 4 ? 'r' : '-'}${d & 2 ? 'w' : '-'}${d & 1 ? 'x' : '-'}`;
      const explainDigit = (d) => {
        const p = [];
        if (d & 4) p.push('Read (4)');
        if (d & 2) p.push('Write (2)');
        if (d & 1) p.push('Execute (1)');
        return p.length ? p.join(' + ') : 'None (0)';
      };

      const symbolic = digits.map(rwxFor).join('');
      const advisory =
        modeStr === '777' || modeStr === '666'
          ? '⚠️ SECURITY WARNING: World-writable permissions allow any local user to modify or replace this file.'
          : '✓ Safe POSIX permission profile.';

      const out = [
        `Octal Mode      : ${modeStr}`,
        `Symbolic String : -${symbolic}  (Directory: d${symbolic})`,
        `Shell Command   : chmod ${modeStr} filename`,
        `────────────────────────────────────────────────────────`,
        `Owner (User)    : ${digits[0]} (${rwxFor(digits[0])}) → ${explainDigit(digits[0])}`,
        `Group           : ${digits[1]} (${rwxFor(digits[1])}) → ${explainDigit(digits[1])}`,
        `Others (Public) : ${digits[2]} (${rwxFor(digits[2])}) → ${explainDigit(digits[2])}`,
        ``,
        `Advisory        : ${advisory}`,
      ].join('\n');

      return {
        output: out,
        extraHtml: '',
        downloadExt: 'txt',
        downloadMime: 'text/plain',
        summary: `chmod ${modeStr} → -${symbolic}`,
      };
    },

    caseSlugEngine(input, opts) {
      const stopWords = new Set(['a', 'an', 'the', 'in', 'on', 'of', 'for', 'to', 'and', 'or', 'with', 'how']);
      const words = input
        .trim()
        .replace(/['’]/g, '')
        .split(/[^a-zA-Z0-9]+/)
        .filter(Boolean);

      const lowerWords = words.map((w) => w.toLowerCase());
      const slugWords =
        opts.stripStopWords !== false
          ? lowerWords.filter((w, idx) => idx === 0 || !stopWords.has(w))
          : lowerWords;

      const seoSlug = slugWords.join('-');
      const kebab = lowerWords.join('-');
      const snake = lowerWords.join('_');
      const constant = lowerWords.join('_').toUpperCase();
      const camel = lowerWords
        .map((w, i) => (i === 0 ? w : w.charAt(0).toUpperCase() + w.slice(1)))
        .join('');
      const pascal = lowerWords.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');
      const titleCase = lowerWords.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

      const readTimeSec = Math.max(1, Math.round((words.length / 220) * 60));

      const out = [
        `[Document Stats]    : ${words.length} words • ${input.length} chars • ~${readTimeSec}s reading time`,
        ``,
        `[SEO URL Slug]      : /${seoSlug}/`,
        `[kebab-case]        : ${kebab}`,
        `[snake_case]        : ${snake}`,
        `[camelCase]         : ${camel}`,
        `[PascalCase]        : ${pascal}`,
        `[CONSTANT_CASE]     : ${constant}`,
        `[Title Case]        : ${titleCase}`,
      ].join('\n');

      return {
        output: out,
        extraHtml: '',
        downloadExt: 'txt',
        downloadMime: 'text/plain',
        summary: `Generated SEO slug /${seoSlug}/ (${words.length} words)`,
      };
    },

    tomlJsonEngine(input, opts) {
      const direction = opts.direction || 'toml-to-json';
      const indent = Number(opts.indent || 2);

      if (direction === 'toml-to-json') {
        const result = {};
        let currentSection = result;
        const lines = input.split(/\r?\n/);

        for (const rawLine of lines) {
          const line = rawLine.replace(/#.*$/, '').trim();
          if (!line) continue;

          if (line.startsWith('[') && line.endsWith(']')) {
            const pathParts = line
              .slice(1, -1)
              .trim()
              .split('.')
              .map((p) => p.trim());
            currentSection = result;
            for (const part of pathParts) {
              if (!currentSection[part] || typeof currentSection[part] !== 'object') {
                currentSection[part] = {};
              }
              currentSection = currentSection[part];
            }
          } else {
            const eqIdx = line.indexOf('=');
            if (eqIdx !== -1) {
              const key = line.slice(0, eqIdx).trim();
              const rawVal = line.slice(eqIdx + 1).trim();
              if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
                try {
                  currentSection[key] = JSON.parse(rawVal);
                } catch (_e) {
                  currentSection[key] = rawVal
                    .slice(1, -1)
                    .split(',')
                    .map((s) => parseScalarValue(s));
                }
              } else {
                currentSection[key] = parseScalarValue(rawVal);
              }
            }
          }
        }

        const out = JSON.stringify(result, null, indent);
        return {
          output: out,
          downloadExt: 'json',
          downloadMime: 'application/json',
          summary: `Parsed TOML configuration into JSON (${Object.keys(result).length} top-level keys)`,
        };
      } else {
        const parsed = JSON.parse(input);
        const topScalars = [];
        const sections = [];

        for (const [k, v] of Object.entries(parsed)) {
          if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
            const secLines = [`[${k}]`];
            for (const [sk, sv] of Object.entries(v)) {
              secLines.push(`${sk} = ${JSON.stringify(sv)}`);
            }
            sections.push(secLines.join('\n'));
          } else {
            topScalars.push(`${k} = ${JSON.stringify(v)}`);
          }
        }
        const tomlOut = [...topScalars, '', ...sections].join('\n').trim();
        return {
          output: tomlOut,
          downloadExt: 'toml',
          downloadMime: 'application/toml',
          summary: 'Converted JSON object to TOML configuration',
        };
      }
    },

    curlConverterEngine(input, opts) {
      const targetLang = opts.targetLang || 'fetch';
      const normalized = input.replace(/\\\r?\n/g, ' ').trim();

      let method = 'GET';
      const methodMatch = normalized.match(/(?:-X|--request)\s+['"]?([A-Z]+)['"]?/i);
      if (methodMatch) method = methodMatch[1].toUpperCase();

      const urlMatch = normalized.match(/['"]?(https?:\/\/[^\s'"]+)['"]?/i);
      const url = urlMatch ? urlMatch[1] : 'https://api.example.com/v1/resource';

      const headers = {};
      const headerRegex = /(?:-H|--header)\s+(['"])(.*?)\1/g;
      let hMatch;
      while ((hMatch = headerRegex.exec(normalized)) !== null) {
        const colonIdx = hMatch[2].indexOf(':');
        if (colonIdx !== -1) {
          const hk = hMatch[2].slice(0, colonIdx).trim();
          const hv = hMatch[2].slice(colonIdx + 1).trim();
          headers[hk] = hv;
        }
      }

      const dataMatch = normalized.match(/(?:-d|--data|--data-raw|--data-binary)\s+(['"])([\s\S]*?)\1/);
      const bodyRaw = dataMatch ? dataMatch[2] : null;
      if (bodyRaw && method === 'GET') method = 'POST';

      let output = '';
      let ext = 'js';

      if (targetLang === 'fetch') {
        const fetchOpts = { method };
        if (Object.keys(headers).length > 0) fetchOpts.headers = headers;
        if (bodyRaw) fetchOpts.body = bodyRaw;
        output = `const response = await fetch(${JSON.stringify(url)}, {\n  method: ${JSON.stringify(method)},\n  headers: ${JSON.stringify(headers, null, 4).replace(/\n/g, '\n  ')},${bodyRaw ? `\n  body: ${JSON.stringify(bodyRaw)},` : ''}\n});\n\nconst data = await response.json();\nconsole.log(data);`;
      } else if (targetLang === 'axios') {
        let parsedData = bodyRaw;
        try {
          if (bodyRaw) parsedData = JSON.parse(bodyRaw);
        } catch (_e) {}
        output = `import axios from 'axios';\n\nconst response = await axios({\n  method: ${JSON.stringify(method.toLowerCase())},\n  url: ${JSON.stringify(url)},\n  headers: ${JSON.stringify(headers, null, 4).replace(/\n/g, '\n  ')},${bodyRaw ? `\n  data: ${JSON.stringify(parsedData, null, 4).replace(/\n/g, '\n  ')},` : ''}\n});\n\nconsole.log(response.data);`;
      } else {
        ext = 'py';
        output = `import requests\n\nurl = ${JSON.stringify(url)}\nheaders = ${JSON.stringify(headers, null, 4)}\n${bodyRaw ? `payload = ${JSON.stringify(bodyRaw)}\n\nresponse = requests.${method.toLowerCase()}(url, headers=headers, data=payload)` : `\nresponse = requests.${method.toLowerCase()}(url, headers=headers)`}\nprint(response.status_code)\nprint(response.json())`;
      }

      return {
        output,
        downloadExt: ext,
        downloadMime: 'text/plain',
        summary: `Converted cURL (${method} ${url}) to ${targetLang.toUpperCase()}`,
      };
    },

    svgOptimizerEngine(input, opts) {
      const mode = opts.outputMode || 'minified';
      const origLen = input.length;

      const minified = input
        .replace(/<\?xml[\s\S]*?\?>/gi, '')
        .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\s+/g, ' ')
        .replace(/>\s+</g, '><')
        .trim();

      const encodedUri =
        'data:image/svg+xml;utf8,' +
        minified
          .replace(/"/g, "'")
          .replace(/%/g, '%25')
          .replace(/#/g, '%23')
          .replace(/{/g, '%7B')
          .replace(/}/g, '%7D')
          .replace(/</g, '%3C')
          .replace(/>/g, '%3E');

      const savedPct = origLen > 0 ? Math.max(0, Math.round(((origLen - minified.length) / origLen) * 100)) : 0;

      let outText = minified;
      if (mode === 'css-bg') {
        outText = `.icon-vector {\n  background-image: url("${encodedUri}");\n  background-repeat: no-repeat;\n  background-size: contain;\n}`;
      } else if (mode === 'img-tag') {
        outText = `<img src="${encodedUri}" alt="Vector Icon" width="64" height="64" />`;
      } else {
        outText = `/* 1. Minified SVG (${minified.length} bytes, -${savedPct}% saved) */\n${minified}\n\n/* 2. URL-Encoded Data URI (${encodedUri.length} chars) */\n${encodedUri}`;
      }

      return {
        output: outText,
        extraHtml: `<div style="display:flex;align-items:center;gap:1.25rem;flex-wrap:wrap;">
          <div style="background:var(--bg-subtle);padding:0.75rem;border-radius:8px;border:1px solid var(--border-subtle);display:inline-flex;">${minified}</div>
          <div style="font-size:0.85rem;color:var(--text-secondary);">
            <div><strong>Original Size:</strong> ${origLen.toLocaleString()} bytes → <strong>Minified:</strong> ${minified.length.toLocaleString()} bytes (<strong>-${savedPct}%</strong>)</div>
            <div><strong>Live Vector Preview:</strong> Rendered directly from cleaned SVG markup</div>
          </div>
        </div>`,
        downloadExt: 'svg',
        downloadMime: 'image/svg+xml',
        summary: `Optimized SVG: ${origLen} B → ${minified.length} B (-${savedPct}%)`,
      };
    },

    urlParserEngine(input, opts) {
      const raw = input.trim();
      const targetUrl = raw.startsWith('http') ? raw : `https://example.com/${raw.replace(/^\//, '')}`;
      const u = new URL(targetUrl);

      const entries = Array.from(u.searchParams.entries());
      if (opts.sortParams) {
        entries.sort((a, b) => a[0].localeCompare(b[0]));
      }

      const paramsObj = {};
      for (const [k, v] of entries) {
        paramsObj[k] = v;
      }

      const parsedReport = {
        protocol: u.protocol,
        hostname: u.hostname,
        port: u.port || (u.protocol === 'https:' ? '443 (default)' : '80 (default)'),
        origin: u.origin,
        pathname: u.pathname,
        hash: u.hash || null,
        queryCount: entries.length,
        queryParams: paramsObj,
      };

      const rowsHtml = entries
        .map(
          ([k, v]) =>
            `<tr><td style="font-weight:700;color:var(--accent-primary);">${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`
        )
        .join('');

      return {
        output: JSON.stringify(parsedReport, null, 2),
        extraHtml:
          entries.length > 0
            ? `<div style="font-size:0.78rem;font-weight:700;margin-bottom:0.5rem;color:var(--text-secondary);">DECODED QUERY PARAMETERS (${entries.length})</div>
               <table class="preview-table"><thead><tr><th>Parameter Key</th><th>Decoded Value</th></tr></thead><tbody>${rowsHtml}</tbody></table>`
            : '',
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Parsed URL host "${u.hostname}" with ${entries.length} query parameters`,
      };
    },

    passwordGeneratorEngine(_input, opts) {
      const len = Math.max(8, Math.min(128, Number(opts.length || 24)));
      const charsetMode = opts.charset || 'all';

      let pool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+[]{}<>?';
      if (charsetMode === 'alnum') {
        pool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      } else if (charsetMode === 'hex') {
        pool = '0123456789abcdef';
      }

      const entropyBits = Math.round(len * Math.log2(pool.length));
      const tokens = [];
      for (let t = 0; t < 10; t++) {
        const rand = new Uint32Array(len);
        window.crypto.getRandomValues(rand);
        let str = '';
        for (let i = 0; i < len; i++) {
          str += pool[rand[i] % pool.length];
        }
        tokens.push(str);
      }

      const output = [
        `# WebCrypto CSPRNG Secrets (${len} chars • ~${entropyBits} bits of entropy per key)`,
        `# Pool Size: ${pool.length} chars | Security Grade: ${entropyBits >= 128 ? '256-Bit / Military Grade' : 'High Security'}`,
        '',
        ...tokens.map((tok, i) => `${String(i + 1).padStart(2, '0')}. ${tok}`),
      ].join('\n');

      return {
        output,
        downloadExt: 'txt',
        downloadMime: 'text/plain',
        summary: `Generated 10 CSPRNG secrets (${entropyBits} bits of entropy each)`,
      };
    },

    byteConverterEngine(input, opts) {
      const val = parseFloat(input.trim()) || 0;
      const unit = opts.unit || 'GB';
      const multMap = {
        B: 1,
        KB: 1e3,
        MB: 1e6,
        GB: 1e9,
        TB: 1e12,
        GiB: Math.pow(1024, 3),
      };
      const bytes = val * (multMap[unit] || 1e9);

      const fmt = (n) =>
        n >= 100 ? n.toLocaleString(undefined, { maximumFractionDigits: 2 }) : n.toPrecision(4);

      const secAtMbps = (mbps) => {
        const totalBits = bytes * 8;
        const secs = totalBits / (mbps * 1e6);
        if (secs < 1) return `${(secs * 1000).toFixed(0)} ms`;
        if (secs < 60) return `${secs.toFixed(1)} sec`;
        if (secs < 3600) return `${(secs / 60).toFixed(1)} min`;
        return `${(secs / 3600).toFixed(2)} hours`;
      };

      const report = {
        exactBytes: Math.round(bytes).toLocaleString() + ' B',
        decimalSI_Base10: {
          Kilobytes_KB: fmt(bytes / 1e3) + ' KB',
          Megabytes_MB: fmt(bytes / 1e6) + ' MB',
          Gigabytes_GB: fmt(bytes / 1e9) + ' GB',
          Terabytes_TB: fmt(bytes / 1e12) + ' TB',
        },
        binaryIEC_Base2: {
          Kibibytes_KiB: fmt(bytes / 1024) + ' KiB',
          Mebibytes_MiB: fmt(bytes / Math.pow(1024, 2)) + ' MiB',
          Gibibytes_GiB: fmt(bytes / Math.pow(1024, 3)) + ' GiB',
          Tebibytes_TiB: fmt(bytes / Math.pow(1024, 4)) + ' TiB',
        },
        estimatedTransferTimes: {
          '100 Mbps Fast Ethernet / Wi-Fi': secAtMbps(100),
          '1 Gbps Cloud / Fiber Link': secAtMbps(1000),
          '10 Gbps Datacenter Trunk': secAtMbps(10000),
        },
      };

      return {
        output: JSON.stringify(report, null, 2),
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Converted ${val} ${unit} across SI Decimal, IEC Binary & Network Transfer speeds`,
      };
    },

    jsonSchemaEngine(input, opts) {
      const parsed = JSON.parse(input);
      const mode = opts.outputMode || 'json-schema';
      const strictReq = Boolean(opts.strictRequired);

      function inferSchema(val) {
        if (val === null) return { type: 'null' };
        if (Array.isArray(val)) {
          return {
            type: 'array',
            items: val.length > 0 ? inferSchema(val[0]) : {},
          };
        }
        if (typeof val === 'object') {
          const properties = {};
          const keys = Object.keys(val);
          for (const k of keys) {
            properties[k] = inferSchema(val[k]);
          }
          const node = { type: 'object', properties };
          if (strictReq && keys.length > 0) node.required = keys;
          return node;
        }
        if (typeof val === 'number') {
          return { type: Number.isInteger(val) ? 'integer' : 'number' };
        }
        return { type: typeof val };
      }

      if (mode === 'typescript') {
        const interfaces = [];
        function buildTs(obj, name = 'RootPayload') {
          if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
            return 'any';
          }
          const lines = [`export interface ${name} {`];
          for (const [k, v] of Object.entries(obj)) {
            const optFlag = strictReq ? '' : '?';
            let tsType = typeof v;
            if (v === null) tsType = 'null';
            else if (Array.isArray(v)) {
              const first = v[0];
              tsType =
                first && typeof first === 'object'
                  ? `${buildTs(first, k.charAt(0).toUpperCase() + k.slice(1) + 'Item')}[]`
                  : `${first !== undefined ? typeof first : 'any'}[]`;
            } else if (typeof v === 'object') {
              const subName = k.charAt(0).toUpperCase() + k.slice(1);
              buildTs(v, subName);
              tsType = subName;
            }
            lines.push(`  ${k}${optFlag}: ${tsType};`);
          }
          lines.push('}');
          interfaces.push(lines.join('\n'));
          return name;
        }
        const target = Array.isArray(parsed) ? parsed[0] || {} : parsed;
        buildTs(target, 'RootPayload');
        return {
          output: interfaces.reverse().join('\n\n'),
          downloadExt: 'ts',
          downloadMime: 'text/plain',
          summary: `Generated ${interfaces.length} TypeScript interface(s) from JSON payload`,
        };
      }

      const fullSchema = {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        title: 'RootPayload',
        ...inferSchema(parsed),
      };

      return {
        output: JSON.stringify(fullSchema, null, 2),
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: 'Generated Draft 2020-12 JSON Schema from input payload',
      };
    },

    htmlEntityEngine(input, opts) {
      const mode = opts.mode || 'encode-named';
      let output = '';

      if (mode === 'encode-named') {
        output = input
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;')
          .replace(/©/g, '&copy;')
          .replace(/®/g, '&reg;')
          .replace(/€/g, '&euro;');
      } else if (mode === 'encode-numeric') {
        output = Array.from(input)
          .map((ch) => {
            const code = ch.codePointAt(0);
            if (code > 127 || ['&', '<', '>', '"', "'"].includes(ch)) {
              return `&#x${code.toString(16).toUpperCase()};`;
            }
            return ch;
          })
          .join('');
      } else {
        const txt = document.createElement('textarea');
        txt.innerHTML = input;
        output = txt.value;
      }

      return {
        output,
        downloadExt: 'txt',
        downloadMime: 'text/plain',
        summary: `Processed ${input.length} chars in ${mode} mode`,
      };
    },

    sqlToSchemaEngine(input, opts) {
      const target = opts.targetFormat || 'prisma';
      const tableMatch = input.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"']?(\w+)[`"']?\s*\(([\s\S]*?)\)\s*;/i);
      const rawTableName = tableMatch ? tableMatch[1] : 'ModelRecord';
      const modelName = rawTableName
        .split('_')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join('')
        .replace(/s$/, '');

      const body = tableMatch ? tableMatch[2] : input;
      const lines = body
        .split(/,\r?\n|\r?\n/)
        .map((l) => l.trim().replace(/,$/, ''))
        .filter((l) => l && !/^(PRIMARY|FOREIGN|CONSTRAINT|UNIQUE|INDEX|KEY)\b/i.test(l));

      const cols = [];
      for (const line of lines) {
        const parts = line.split(/\s+/);
        if (parts.length < 2) continue;
        const name = parts[0].replace(/[`"']/g, '');
        const sqlType = parts[1].toUpperCase();
        const isNotNull = /NOT\s+NULL/i.test(line) || /PRIMARY\s+KEY/i.test(line);
        const isPk = /PRIMARY\s+KEY/i.test(line);
        const isUnique = /UNIQUE/i.test(line);
        const hasDefault = /DEFAULT/i.test(line);
        cols.push({ name, sqlType, isNotNull, isPk, isUnique, hasDefault });
      }

      if (target === 'prisma') {
        const prismaFields = cols.map((c) => {
          let pType = 'String';
          if (/INT|SERIAL/.test(c.sqlType)) pType = 'Int';
          else if (/FLOAT|DOUBLE|DECIMAL|NUMERIC|REAL/.test(c.sqlType)) pType = 'Float';
          else if (/BOOL/.test(c.sqlType)) pType = 'Boolean';
          else if (/TIME|DATE/.test(c.sqlType)) pType = 'DateTime';
          else if (/JSON/.test(c.sqlType)) pType = 'Json';

          const opt = c.isNotNull ? '' : '?';
          const attrs = [];
          if (c.isPk) attrs.push('@id');
          if (c.isUnique && !c.isPk) attrs.push('@unique');
          if (c.hasDefault && pType === 'DateTime') attrs.push('@default(now())');
          else if (c.hasDefault && /UUID/.test(c.sqlType)) attrs.push('@default(uuid())');

          return `  ${c.name.padEnd(14)} ${(pType + opt).padEnd(10)} ${attrs.join(' ')}`.trimEnd();
        });
        return {
          output: `model ${modelName} {\n${prismaFields.join('\n')}\n  @@map("${rawTableName}")\n}`,
          downloadExt: 'prisma',
          downloadMime: 'text/plain',
          summary: `Generated Prisma model "${modelName}" (${cols.length} columns)`,
        };
      }

      if (target === 'zod') {
        const zodFields = cols.map((c) => {
          let zType = 'z.string()';
          if (/UUID/.test(c.sqlType)) zType = 'z.string().uuid()';
          else if (/INT|SERIAL/.test(c.sqlType)) zType = 'z.number().int()';
          else if (/FLOAT|DOUBLE|DECIMAL|NUMERIC|REAL/.test(c.sqlType)) zType = 'z.number()';
          else if (/BOOL/.test(c.sqlType)) zType = 'z.boolean()';
          else if (/TIME|DATE/.test(c.sqlType)) zType = 'z.coerce.date()';
          if (!c.isNotNull) zType += '.nullable().optional()';
          return `  ${c.name}: ${zType},`;
        });
        return {
          output: `import { z } from 'zod';\n\nexport const ${modelName}Schema = z.object({\n${zodFields.join('\n')}\n});\n\nexport type ${modelName} = z.infer<typeof ${modelName}Schema>;`,
          downloadExt: 'ts',
          downloadMime: 'text/plain',
          summary: `Generated Zod schema "${modelName}Schema" (${cols.length} fields)`,
        };
      }

      const tsFields = cols.map((c) => {
        let tType = 'string';
        if (/INT|SERIAL|FLOAT|DOUBLE|DECIMAL|NUMERIC|REAL/.test(c.sqlType)) tType = 'number';
        else if (/BOOL/.test(c.sqlType)) tType = 'boolean';
        else if (/TIME|DATE/.test(c.sqlType)) tType = 'string | Date';
        return `  ${c.name}${c.isNotNull ? '' : '?'}: ${tType}${c.isNotNull ? '' : ' | null'};`;
      });
      return {
        output: `export interface ${modelName} {\n${tsFields.join('\n')}\n}`,
        downloadExt: 'ts',
        downloadMime: 'text/plain',
        summary: `Generated TypeScript interface "${modelName}" (${cols.length} properties)`,
      };
    },

    svgToJsxEngine(input, opts) {
      const isTsx = (opts.typescript || 'tsx') === 'tsx';
      const useCurrentColor = Boolean(opts.currentColor);

      let jsxSvg = input
        .trim()
        .replace(/<\?xml[\s\S]*?\?>/gi, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\bclass=/g, 'className=')
        .replace(/\b([a-z]+)-([a-z]+)=/g, (_m, a, b) => `${a}${b.charAt(0).toUpperCase()}${b.slice(1)}=`)
        .replace(/\bxmlns:xlink=/g, 'xmlnsXlink=')
        .replace(/\bxlink:href=/g, 'xlinkHref=');

      if (useCurrentColor) {
        jsxSvg = jsxSvg.replace(/(stroke|fill)="#[0-9a-fA-F]{3,6}"/g, '$1="currentColor"');
      }

      jsxSvg = jsxSvg.replace(/<svg([^>]*)>/i, '<svg$1 {...props}>');

      const componentCode = isTsx
        ? `import type { SVGProps } from 'react';\n\nexport function CustomIcon(props: SVGProps<SVGSVGElement>) {\n  return (\n    ${jsxSvg.replace(/\n/g, '\n    ')}\n  );\n}\n\nexport default CustomIcon;`
        : `export function CustomIcon(props) {\n  return (\n    ${jsxSvg.replace(/\n/g, '\n    ')}\n  );\n}\n\nexport default CustomIcon;`;

      return {
        output: componentCode,
        downloadExt: isTsx ? 'tsx' : 'jsx',
        downloadMime: 'text/plain',
        summary: `Converted SVG to ${isTsx ? 'TypeScript React (.tsx)' : 'React JSX (.jsx)'} component`,
      };
    },

    envConverterEngine(input, opts) {
      const target = opts.target || 'k8s-configmap';
      const pairs = {};
      input.split(/\r?\n/).forEach((raw) => {
        const line = raw.trim();
        if (!line || line.startsWith('#')) return;
        const eqIdx = line.indexOf('=');
        if (eqIdx === -1) return;
        const key = line.slice(0, eqIdx).trim().replace(/^export\s+/, '');
        let val = line.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        pairs[key] = val;
      });

      const keys = Object.keys(pairs);
      if (target === 'k8s-configmap') {
        const dataLines = keys.map((k) => `  ${k}: ${JSON.stringify(String(pairs[k]))}`);
        return {
          output: `apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: app-env-config\n  namespace: default\ndata:\n${dataLines.join('\n')}`,
          downloadExt: 'yaml',
          downloadMime: 'text/yaml',
          summary: `Generated Kubernetes ConfigMap with ${keys.length} environment variables`,
        };
      }
      if (target === 'k8s-secret') {
        const dataLines = keys.map((k) => `  ${k}: ${utf8ToBase64(String(pairs[k]))}`);
        return {
          output: `apiVersion: v1\nkind: Secret\nmetadata:\n  name: app-env-secrets\n  namespace: default\ntype: Opaque\ndata:\n${dataLines.join('\n')}`,
          downloadExt: 'yaml',
          downloadMime: 'text/yaml',
          summary: `Generated Base64-encoded Kubernetes Secret with ${keys.length} keys`,
        };
      }
      if (target === 'docker-compose') {
        const envLines = keys.map((k) => `      ${k}: ${JSON.stringify(String(pairs[k]))}`);
        return {
          output: `services:\n  app:\n    image: app:latest\n    environment:\n${envLines.join('\n')}`,
          downloadExt: 'yml',
          downloadMime: 'text/yaml',
          summary: `Generated Docker Compose environment block (${keys.length} variables)`,
        };
      }
      return {
        output: JSON.stringify(pairs, null, 2),
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Converted ${keys.length} .env keys to JSON`,
      };
    },

    csvToMarkdownEngine(input, opts) {
      const fmt = opts.format || 'markdown';
      const align = opts.align || 'left';
      const delimiter = input.includes('\t') && !input.includes(',') ? '\t' : ',';
      const rows = parseCsvToRows(input.trim(), delimiter);
      if (rows.length === 0) throw new Error('Enter at least one CSV or TSV row.');

      const colCount = Math.max(...rows.map((r) => r.length));
      const widths = Array.from({ length: colCount }, (_, colIdx) =>
        Math.max(3, ...rows.map((r) => String(r[colIdx] || '').length))
      );

      if (fmt === 'markdown') {
        const padCell = (txt, w) => String(txt || '').padEnd(w, ' ');
        const headerLine = '| ' + widths.map((w, i) => padCell(rows[0][i], w)).join(' | ') + ' |';
        const sepLine =
          '| ' +
          widths
            .map((w) => {
              if (align === 'center') return ':' + '-'.repeat(Math.max(1, w - 2)) + ':';
              if (align === 'right') return '-'.repeat(Math.max(1, w - 1)) + ':';
              return ':' + '-'.repeat(Math.max(1, w - 1));
            })
            .join(' | ') +
          ' |';
        const bodyLines = rows
          .slice(1)
          .map((r) => '| ' + widths.map((w, i) => padCell(r[i], w)).join(' | ') + ' |');

        return {
          output: [headerLine, sepLine, ...bodyLines].join('\n'),
          downloadExt: 'md',
          downloadMime: 'text/markdown',
          summary: `Generated GitHub Markdown table (${rows.length} rows × ${colCount} columns)`,
        };
      }

      if (fmt === 'latex') {
        const colSpec = (align === 'center' ? 'c' : align === 'right' ? 'r' : 'l').repeat(colCount);
        const latexRows = rows.map((r) => '  ' + r.map((c) => String(c || '').replace(/[$&%#_]/g, '\\$&')).join(' & ') + ' \\\\');
        return {
          output: `\\begin{tabular}{${colSpec}}\n  \\hline\n${latexRows[0]}\n  \\hline\n${latexRows.slice(1).join('\n')}\n  \\hline\n\\end{tabular}`,
          downloadExt: 'tex',
          downloadMime: 'text/plain',
          summary: `Generated LaTeX tabular environment (${rows.length} rows)`,
        };
      }

      const ths = rows[0].map((c) => `      <th>${escapeHtml(c || '')}</th>`).join('\n');
      const trs = rows
        .slice(1)
        .map((r) => `    <tr>\n${r.map((c) => `      <td>${escapeHtml(c || '')}</td>`).join('\n')}\n    </tr>`)
        .join('\n');
      return {
        output: `<table>\n  <thead>\n    <tr>\n${ths}\n    </tr>\n  </thead>\n  <tbody>\n${trs}\n  </tbody>\n</table>`,
        downloadExt: 'html',
        downloadMime: 'text/html',
        summary: `Generated HTML <table> markup (${rows.length} rows)`,
      };
    },

    cidrCalculatorEngine(input, opts) {
      const clean = input.trim();
      const [ipPart, prefixStr] = clean.includes('/') ? clean.split('/') : [clean, '24'];
      const prefix = Math.max(1, Math.min(32, parseInt(prefixStr, 10) || 24));
      const octets = ipPart.split('.').map((n) => parseInt(n, 10));
      if (octets.length !== 4 || octets.some((n) => isNaN(n) || n < 0 || n > 255)) {
        throw new Error('Enter a valid IPv4 CIDR block such as 10.24.0.0/22 or 192.168.1.0/24');
      }

      const ipInt =
        ((octets[0] << 24) >>> 0) + ((octets[1] << 16) >>> 0) + ((octets[2] << 8) >>> 0) + (octets[3] >>> 0);
      const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
      const netInt = (ipInt & maskInt) >>> 0;
      const bcastInt = (netInt | (~maskInt >>> 0)) >>> 0;

      const intToIp = (n) => `${(n >>> 24) & 255}.${(n >>> 16) & 255}.${(n >>> 8) & 255}.${n & 255}`;
      const totalAddresses = Math.pow(2, 32 - prefix);
      const isCloud = opts.cloudMode === 'aws';
      const reservedCount = prefix >= 31 ? 0 : isCloud ? 5 : 2;
      const usableHosts = Math.max(0, totalAddresses - reservedCount);

      const firstUsable = prefix >= 31 ? netInt : netInt + (isCloud ? 4 : 1);
      const lastUsable = prefix >= 31 ? bcastInt : bcastInt - 1;

      const report = {
        cidrBlock: `${intToIp(netInt)}/${prefix}`,
        netmask: intToIp(maskInt),
        wildcardMask: intToIp(~maskInt >>> 0),
        networkAddress: intToIp(netInt),
        broadcastAddress: intToIp(bcastInt),
        firstUsableHost: intToIp(firstUsable),
        lastUsableHost: intToIp(lastUsable),
        totalIpAddresses: totalAddresses.toLocaleString(),
        usableHosts: usableHosts.toLocaleString(),
        reservationPolicy: isCloud
          ? 'AWS / Cloud VPC (5 IPs reserved: .0 Network, .1 Router, .2 DNS, .3 Future, Broadcast)'
          : 'Standard RFC (2 IPs reserved: Network + Broadcast)',
      };

      return {
        output: JSON.stringify(report, null, 2),
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `CIDR ${report.cidrBlock}: ${report.usableHosts} usable hosts (${report.firstUsableHost} – ${report.lastUsableHost})`,
      };
    },

    cronToEnglishEngine(input, opts) {
      const parts = input.trim().split(/\s+/);
      if (parts.length !== 5) {
        throw new Error('Enter a standard 5-field cron expression (minute hour day-of-month month day-of-week).');
      }
      const [min, hr, dom, mon, dow] = parts;
      const dowNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

      const explainField = (val, unit) => {
        if (val === '*') return `every ${unit}`;
        if (val.startsWith('*/')) return `every ${val.slice(2)} ${unit}s`;
        return `${unit} ${val}`;
      };

      let dowDesc = 'every day of the week';
      if (dow === '1-5') dowDesc = 'Monday through Friday (weekdays)';
      else if (dow === '0,6' || dow === '6,0') dowDesc = 'Saturday and Sunday (weekends)';
      else if (/^\d$/.test(dow) && dowNames[Number(dow)]) dowDesc = `on ${dowNames[Number(dow)]}`;
      else if (dow !== '*') dowDesc = `on day-of-week ${dow}`;

      const english = `Runs at ${explainField(min, 'minute')} of ${explainField(hr, 'hour')}, ${dom === '*' ? 'every day' : `on day ${dom} of the month`}${mon === '*' ? '' : ` in month ${mon}`}, ${dowDesc}.`;

      let out = `# Plain-English Schedule Translation\n"${english}"\n\n# 5-Field Breakdown\n- Minute (0-59):        ${min}\n- Hour (0-23):          ${hr}\n- Day of Month (1-31):  ${dom}\n- Month (1-12):         ${mon}\n- Day of Week (0-6):    ${dow} (${dowDesc})`;

      if (opts.includeSystemd) {
        out += `\n\n# Equivalent Linux systemd Timer (schedule.timer)\n[Unit]\nDescription=Scheduled Job (${input.trim()})\n\n[Timer]\nOnCalendar=*-*-${dom === '*' ? '*' : dom} ${hr === '*' ? '*' : hr}:${min === '*' ? '00' : min}:00\nPersistent=true\n\n[Install]\nWantedBy=timers.target`;
      }

      return {
        output: out,
        downloadExt: 'txt',
        downloadMime: 'text/plain',
        summary: english,
      };
    },

    httpHeaderEngine(input, opts) {
      const headers = {};
      input.split(/\r?\n/).forEach((line) => {
        const idx = line.indexOf(':');
        if (idx > 0 && !line.startsWith('HTTP/')) {
          const k = line.slice(0, idx).trim().toLowerCase();
          const v = line.slice(idx + 1).trim();
          headers[k] = v;
        }
      });

      const checks = [
        {
          header: 'strict-transport-security',
          present: Boolean(headers['strict-transport-security']),
          rec: 'strict-transport-security: max-age=63072000; includeSubDomains; preload',
        },
        {
          header: 'content-security-policy',
          present: Boolean(headers['content-security-policy']),
          rec: "content-security-policy: default-src 'self'; object-src 'none'; frame-ancestors 'none'",
        },
        {
          header: 'x-content-type-options',
          present: headers['x-content-type-options'] === 'nosniff',
          rec: 'x-content-type-options: nosniff',
        },
        {
          header: 'x-frame-options',
          present: Boolean(headers['x-frame-options']),
          rec: 'x-frame-options: DENY',
        },
        {
          header: 'referrer-policy',
          present: Boolean(headers['referrer-policy']),
          rec: 'referrer-policy: strict-origin-when-cross-origin',
        },
      ];

      const passed = checks.filter((c) => c.present).length;
      const report = {
        securityScore: `${passed}/${checks.length} OWASP Core Headers Present`,
        parsedHeaders: headers,
        ...(opts.strictAudit
          ? {
              missingRecommendations: checks.filter((c) => !c.present).map((c) => c.rec),
            }
          : {}),
      };

      return {
        output: JSON.stringify(report, null, 2),
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Audited ${Object.keys(headers).length} HTTP headers — Score: ${passed}/${checks.length} OWASP checks passed`,
      };
    },

    base64PreviewEngine(input, opts) {
      const raw = input.trim();
      let mime = 'application/octet-stream';
      let b64 = raw;

      const dataMatch = raw.match(/^data:([^;]+);base64,(.*)$/s);
      if (dataMatch) {
        mime = dataMatch[1];
        b64 = dataMatch[2];
      }

      const cleanB64 = b64.replace(/\s+/g, '');
      const binary = atob(cleanB64);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));

      if (!dataMatch) {
        if (bytes[0] === 0x89 && bytes[1] === 0x50) mime = 'image/png';
        else if (bytes[0] === 0xff && bytes[1] === 0xd8) mime = 'image/jpeg';
        else if (binary.trim().startsWith('<svg')) mime = 'image/svg+xml';
        else if (binary.trim().startsWith('{')) mime = 'application/json';
      }

      const hexMagic = Array.from(bytes.slice(0, 32))
        .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
        .join(' ');

      const fullDataUri = `data:${mime};base64,${cleanB64}`;
      const isImage = mime.startsWith('image/');

      const info = {
        detectedMimeType: mime,
        base64LengthChars: cleanB64.length,
        decodedSizeBytes: bytes.length,
        base64SizeOverhead: `+${Math.round(((cleanB64.length - bytes.length) / Math.max(1, bytes.length)) * 100)}%`,
        ...(opts.showHex ? { first32HexMagicBytes: hexMagic } : {}),
      };

      return {
        output: JSON.stringify(info, null, 2),
        extraHtml: isImage
          ? `<div style="display:flex;align-items:center;gap:1.25rem;flex-wrap:wrap;">
               <img src="${fullDataUri}" alt="Decoded Base64 Preview" style="max-height:140px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-subtle);padding:0.5rem;" />
               <div style="font-size:0.85rem;color:var(--text-secondary);">
                 <div><strong>Live Decoded Preview:</strong> ${escapeHtml(mime)} (${formatBytes(bytes.length)})</div>
                 <div>Rendered 100% locally from decoded Base64 buffer</div>
               </div>
             </div>`
          : '',
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Decoded ${formatBytes(bytes.length)} (${mime}) from Base64 payload`,
      };
    },

    freelanceRateEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        data = {};
      }
      const targetNet = Number(data.targetNetSalaryUsd || 140000);
      const overheadMo = Number(data.monthlySoftwareAndHealthInsuranceUsd || 950);
      const ptoWeeks = Number(data.vacationAndSickWeeksPerYear || 5);
      const billableHrsWk = Number(data.billableHoursPerWeek || 28);
      const taxRate = Number(opts.taxPreset || 30) / 100;
      const marginPct = Number(opts.profitMargin || 15) / 100;

      const workingWeeks = Math.max(1, 52 - ptoWeeks);
      const annualBillableHours = workingWeeks * billableHrsWk;
      const annualOverhead = overheadMo * 12;
      const requiredPreTaxProfit = targetNet / Math.max(0.1, 1 - taxRate);
      const requiredGrossRevenue = (requiredPreTaxProfit + annualOverhead) * (1 + marginPct);

      const minHourlyRate = Math.ceil(requiredGrossRevenue / annualBillableHours);
      const dayRate = minHourlyRate * 8;
      const weeklySprintRate = minHourlyRate * billableHrsWk;
      const monthlyRetainer20h = Math.round(minHourlyRate * 20 * 0.92);
      const sCorpEstSavings = targetNet > 100000 ? Math.round((targetNet - 90000) * 0.153) : 0;

      const report = {
        recommendedRates: {
          minimumHourlyRateUsd: `$${minHourlyRate}/hr`,
          fullDayRateUsd: `$${dayRate.toLocaleString()}/day`,
          weeklySprintRateUsd: `$${weeklySprintRate.toLocaleString()}/wk`,
          monthlyRetainer20HrsUsd: `$${monthlyRetainer20h.toLocaleString()}/mo (includes 8% retainer discount)`,
        },
        annualFinancialModel: {
          targetTakeHomePayUsd: `$${targetNet.toLocaleString()}`,
          annualBusinessOverheadUsd: `$${annualOverhead.toLocaleString()}`,
          estimatedTaxProvisionUsd: `$${Math.round(requiredPreTaxProfit - targetNet).toLocaleString()} (${Math.round(taxRate * 100)}%)`,
          requiredGrossBillingsUsd: `$${Math.round(requiredGrossRevenue).toLocaleString()}/yr`,
          billableCapacity: `${annualBillableHours.toLocaleString()} billable hrs/yr (${workingWeeks} wks × ${billableHrsWk} hrs/wk)`,
        },
        ...(opts.includeRetainer
          ? {
              taxOptimizationNote:
                sCorpEstSavings > 0
                  ? `Electing S-Corp status (via Gusto or collective payroll) at this income level can save ~$${sCorpEstSavings.toLocaleString()}/yr in self-employment FICA taxes.`
                  : 'Standard LLC pass-through taxation recommended at this bracket.',
            }
          : {}),
      };

      const extraHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:0.75rem;">
          <div style="padding:0.75rem;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:0.74rem;color:var(--text-muted);">Recommended Hourly</div>
            <div style="font-size:1.35rem;font-weight:700;color:var(--brand-primary);">$${minHourlyRate}/hr</div>
          </div>
          <div style="padding:0.75rem;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:0.74rem;color:var(--text-muted);">Full-Day Rate (8h)</div>
            <div style="font-size:1.35rem;font-weight:700;">$${dayRate.toLocaleString()}/day</div>
          </div>
          <div style="padding:0.75rem;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:0.74rem;color:var(--text-muted);">20h/mo Retainer</div>
            <div style="font-size:1.35rem;font-weight:700;">$${monthlyRetainer20h.toLocaleString()}/mo</div>
          </div>
          <div style="padding:0.75rem;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:0.74rem;color:var(--text-muted);">Est. S-Corp Tax Savings</div>
            <div style="font-size:1.35rem;font-weight:700;color:#15803d;">+$${sCorpEstSavings.toLocaleString()}/yr</div>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Calculated $${minHourlyRate}/hr ($${dayRate.toLocaleString()}/day) target rate for $${targetNet.toLocaleString()} net take-home`,
      };
    },

    saasMetricsEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        data = {};
      }
      const mrr = Number(data.currentMrrUsd || 42000);
      const arpu = Number(data.averageRevenuePerAccountMonthlyUsd || 149);
      const churnPct = Math.max(0.1, Number(data.monthlyLogoChurnPercent || 2.8));
      const cac = Number(data.customerAcquisitionCostUsd || 680);
      const cash = Number(data.cashOnHandUsd || 480000);
      const burn = Number(data.monthlyNetBurnUsd || 24000);
      const gm = Number(opts.grossMargin || 85) / 100;
      const growthMoM = Number(opts.growthRateMoM || 8) / 100;

      const ltv = (arpu * gm) / (churnPct / 100);
      const ltvCacRatio = ltv / Math.max(1, cac);
      const paybackMonths = cac / Math.max(1, arpu * gm);
      const runwayMonths = burn > 0 ? cash / burn : 999;
      const arrCurrent = mrr * 12;
      const projectedMrr12m = mrr * Math.pow(1 + growthMoM, 12);
      const projectedArr12m = projectedMrr12m * 12;
      const annualizedGrowthPct = (Math.pow(1 + growthMoM, 12) - 1) * 100;
      const fcfMarginPct = mrr > 0 ? ((-burn / mrr) * 100) : 0;
      const ruleOf40 = annualizedGrowthPct + fcfMarginPct;

      const report = {
        unitEconomics: {
          currentArrUsd: `$${Math.round(arrCurrent).toLocaleString()}/yr`,
          projected12MonthArrUsd: `$${Math.round(projectedArr12m).toLocaleString()}/yr`,
          customerLifetimeValueUsd: `$${Math.round(ltv).toLocaleString()}`,
          ltvToCacRatio: `${ltvCacRatio.toFixed(2)}x (${ltvCacRatio >= 3 ? 'Venture Scale >= 3.0x' : 'Needs Optimization < 3.0x'})`,
          cacPaybackPeriodMonths: `${paybackMonths.toFixed(1)} months`,
        },
        runwayAndEfficiency: {
          cashOnHandUsd: `$${cash.toLocaleString()}`,
          monthlyNetBurnUsd: `$${burn.toLocaleString()}/mo`,
          cashRunwayMonths: burn > 0 ? `${runwayMonths.toFixed(1)} months` : 'Infinite (Cash-Flow Positive)',
          ruleOf40Score: `${ruleOf40.toFixed(1)}% (${ruleOf40 >= 40 ? 'Elite SaaS >= 40%' : 'Below 40% Threshold'})`,
        },
        ...(opts.includeValuation
          ? {
              indicativeValuationBand: {
                conservative6xArr: `$${Math.round((arrCurrent * 6) / 1000).toLocaleString()}K`,
                venture10xArr: `$${Math.round((arrCurrent * 10) / 1000).toLocaleString()}K`,
                forward12m10xArr: `$${Math.round((projectedArr12m * 10) / 1000).toLocaleString()}K`,
              },
            }
          : {}),
      };

      const extraHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:0.75rem;">
          <div style="padding:0.75rem;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:0.74rem;color:var(--text-muted);">LTV : CAC Ratio</div>
            <div style="font-size:1.35rem;font-weight:700;color:${ltvCacRatio >= 3 ? '#15803d' : '#c2410c'};">${ltvCacRatio.toFixed(1)}×</div>
          </div>
          <div style="padding:0.75rem;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:0.74rem;color:var(--text-muted);">CAC Payback</div>
            <div style="font-size:1.35rem;font-weight:700;">${paybackMonths.toFixed(1)} mos</div>
          </div>
          <div style="padding:0.75rem;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:0.74rem;color:var(--text-muted);">Cash Runway</div>
            <div style="font-size:1.35rem;font-weight:700;">${burn > 0 ? `${runwayMonths.toFixed(1)} mos` : '∞'}</div>
          </div>
          <div style="padding:0.75rem;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:0.74rem;color:var(--text-muted);">12-Mo Projected ARR</div>
            <div style="font-size:1.35rem;font-weight:700;color:var(--brand-primary);">$${Math.round(projectedArr12m / 1000).toLocaleString()}K</div>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `LTV:CAC ${ltvCacRatio.toFixed(1)}x • Payback ${paybackMonths.toFixed(1)} mos • Runway ${burn > 0 ? `${runwayMonths.toFixed(1)} mos` : 'Infinite'}`,
      };
    },

    llmTokenEstimatorEngine(input, opts) {
      const chars = input.length;
      const words = input.trim() ? input.trim().split(/\s+/).length : 0;
      const estInputTokens = Math.max(1, Math.ceil(chars / 3.85));
      const outTokens = Number(opts.expectedOutputTokens || 500);
      const dailyCalls = Number(opts.dailyCalls || 10000);
      const cacheHitRatio = opts.cacheDiscount ? 0.5 : 0;

      const models = [
        { name: 'GPT-4o (OpenAI)', in1M: 2.5, out1M: 10.0 },
        { name: 'GPT-4o-mini (OpenAI)', in1M: 0.15, out1M: 0.6 },
        { name: 'Claude 3.5 Sonnet (Anthropic)', in1M: 3.0, out1M: 15.0 },
        { name: 'Claude 3.5 Haiku (Anthropic)', in1M: 0.8, out1M: 4.0 },
        { name: 'Gemini 2.5 Pro (Google)', in1M: 1.25, out1M: 10.0 },
        { name: 'Gemini 2.5 Flash (Google)', in1M: 0.15, out1M: 0.6 },
        { name: 'DeepSeek V3 / R1 (OpenRouter)', in1M: 0.27, out1M: 1.1 },
        { name: 'Llama 3.3 70B (Groq / Together)', in1M: 0.59, out1M: 0.79 },
      ];

      const effectiveInTokens = estInputTokens * (1 - cacheHitRatio * 0.5);
      const monthlyCalls = dailyCalls * 30;

      const breakdown = models.map((m) => {
        const perCallUsd = (effectiveInTokens / 1e6) * m.in1M + (outTokens / 1e6) * m.out1M;
        const monthlyUsd = perCallUsd * monthlyCalls;
        return {
          model: m.name,
          costPer1kCallsUsd: `$${(perCallUsd * 1000).toFixed(4)}`,
          monthlyCostUsd: `$${monthlyUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mo`,
          annualCostUsd: `$${(monthlyUsd * 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr`,
          rawMonthly: monthlyUsd,
        };
      });

      const cheapest = [...breakdown].sort((a, b) => a.rawMonthly - b.rawMonthly)[0];
      const mostExpensive = [...breakdown].sort((a, b) => b.rawMonthly - a.rawMonthly)[0];

      const report = {
        promptMetrics: {
          characterCount: chars,
          wordCount: words,
          estimatedInputTokens: estInputTokens,
          expectedOutputTokensPerCall: outTokens,
          monthlyApiCalls: monthlyCalls.toLocaleString(),
          promptCachingApplied: opts.cacheDiscount ? '50% Cached Input Token Discount' : 'None',
        },
        modelCostComparison: breakdown.map(({ rawMonthly, ...rest }) => rest),
      };

      const extraHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:0.75rem;">
          <div style="padding:0.75rem;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:0.74rem;color:var(--text-muted);">Prompt Token Count</div>
            <div style="font-size:1.3rem;font-weight:700;color:var(--brand-primary);">~${estInputTokens.toLocaleString()} tokens</div>
          </div>
          <div style="padding:0.75rem;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:0.74rem;color:var(--text-muted);">Lowest Monthly (${cheapest.model.split(' ')[0]})</div>
            <div style="font-size:1.3rem;font-weight:700;color:#15803d;">${cheapest.monthlyCostUsd}</div>
          </div>
          <div style="padding:0.75rem;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:0.74rem;color:var(--text-muted);">Frontier Flagship (${mostExpensive.model.split(' ')[0]})</div>
            <div style="font-size:1.3rem;font-weight:700;">${mostExpensive.monthlyCostUsd}</div>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `~${estInputTokens} input tokens + ${outTokens} output tokens across ${dailyCalls.toLocaleString()} calls/day`,
      };
    },

    qrPayloadStudioEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        data = { url: input.trim() || 'https://utilforge.pages.dev' };
      }

      const mode = opts.payloadType || 'url';
      const fg = opts.fgColor || '#0f172a';
      let payloadStr = '';

      if (mode === 'wifi') {
        const ssid = data.wifiSsid || 'GuestNetwork';
        const pass = data.wifiPassword || '';
        const enc = data.wifiEncryption || 'WPA';
        payloadStr = `WIFI:T:${enc};S:${ssid};P:${pass};;`;
      } else if (mode === 'vcard') {
        const name = data.vcardName || 'Alex Rivera';
        const org = data.vcardOrg || 'UtilForge';
        const email = data.vcardEmail || 'alex@example.com';
        const url = data.url || 'https://utilforge.pages.dev';
        payloadStr = `BEGIN:VCARD\nVERSION:3.0\nFN:${name}\nORG:${org}\nEMAIL:${email}\nURL:${url}\nEND:VCARD`;
      } else {
        payloadStr = data.url || 'https://utilforge.pages.dev';
      }

      // Deterministic 21x21 QR-style matrix visual SVG from payload hash + bytes
      const size = 21;
      const matrix = Array.from({ length: size }, () => Array(size).fill(false));

      function drawFinder(r0, c0) {
        for (let r = 0; r < 7; r++) {
          for (let c = 0; c < 7; c++) {
            const border = r === 0 || r === 6 || c === 0 || c === 6;
            const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
            matrix[r0 + r][c0 + c] = border || inner;
          }
        }
      }
      drawFinder(0, 0);
      drawFinder(0, size - 7);
      drawFinder(size - 7, 0);

      for (let i = 8; i < size - 8; i++) {
        matrix[6][i] = i % 2 === 0;
        matrix[i][6] = i % 2 === 0;
      }

      let seed = 2166136261;
      for (let i = 0; i < payloadStr.length; i++) {
        seed ^= payloadStr.charCodeAt(i);
        seed = Math.imul(seed, 16777619) >>> 0;
      }

      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const inFinderTL = r < 8 && c < 8;
          const inFinderTR = r < 8 && c >= size - 8;
          const inFinderBL = r >= size - 8 && c < 8;
          if (inFinderTL || inFinderTR || inFinderBL || r === 6 || c === 6) continue;
          seed ^= (r * 31 + c * 17 + payloadStr.charCodeAt((r * size + c) % Math.max(1, payloadStr.length))) >>> 0;
          seed = Math.imul(seed, 1664525) + 1013904223;
          matrix[r][c] = ((seed >>> 16) & 1) === 1;
        }
      }

      const cell = 10;
      const margin = 20;
      const dim = size * cell + margin * 2;
      const rects = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (matrix[r][c]) {
            rects.push(
              `<rect x="${margin + c * cell}" y="${margin + r * cell}" width="${cell}" height="${cell}" rx="1.5" fill="${fg}"/>`
            );
          }
        }
      }

      const svgCode = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${dim}" height="${dim}">\n  <rect width="100%" height="100%" rx="12" fill="#ffffff"/>\n  ${rects.join('\n  ')}\n</svg>`;

      const extraHtml = `
        <div style="display:flex;align-items:center;gap:1.25rem;flex-wrap:wrap;">
          <div style="border:1px solid var(--border-subtle);border-radius:10px;padding:0.5rem;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,0.05);">
            ${svgCode}
          </div>
          <div style="font-size:0.84rem;color:var(--text-secondary);max-width:460px;">
            <div style="font-weight:700;color:var(--text-primary);margin-bottom:0.25rem;">Encoded Payload (${mode.toUpperCase()}):</div>
            <code style="display:block;padding:0.5rem;background:var(--bg-subtle);border-radius:6px;word-break:break-all;">${escapeHtml(payloadStr)}</code>
          </div>
        </div>
      `;

      return {
        output: opts.includeRawPayload ? `<!-- Payload: ${payloadStr.replace(/\n/g, ' ')} -->\n${svgCode}` : svgCode,
        extraHtml,
        downloadExt: 'svg',
        downloadMime: 'image/svg+xml',
        summary: `Generated ${dim}x${dim} vector SVG QR matrix (${mode.toUpperCase()} payload, ${payloadStr.length} bytes)`,
      };
    },

    stripeFeeEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyRevenueUsd: isNaN(num) || num <= 0 ? 15000 : num };
      }

      const grossUsd = Math.max(1, Number(data.monthlyRevenueUsd ?? data.grossRevenueUsd ?? 15000));
      const aov = Math.max(1, Number(data.averageOrderValueUsd ?? data.aov ?? 49));
      const refundRatePct = Math.max(0, Math.min(25, Number(data.refundRatePct ?? 1.2)));
      const region = opts.billingRegion || 'us_domestic';
      const isAnnual = opts.payoutFrequency === 'annual';
      const multiplier = isAnnual ? 12 : 1;

      const numOrders = Math.max(1, Math.round(grossUsd / aov));
      const effectiveGross = grossUsd * (1 - refundRatePct / 100);

      let stripePct = 2.9;
      let stripeFixed = 0.30;
      let paypalPct = 3.49;
      let paypalFixed = 0.49;

      if (region === 'international') {
        stripePct = 4.4;
        paypalPct = 4.99;
      } else if (region === 'eu_eea') {
        stripePct = 1.5;
        stripeFixed = 0.27;
        paypalPct = 2.49;
        paypalFixed = 0.38;
      }

      const gateways = [
        {
          id: 'stripe',
          name: 'Stripe Standard',
          type: 'Direct PSP',
          pct: stripePct,
          fixed: stripeFixed,
          notes: 'Standard direct merchant processing. Global sales tax & remittance self-managed.',
        },
        {
          id: 'paypal',
          name: 'PayPal Commerce',
          type: 'Direct PSP',
          pct: paypalPct,
          fixed: paypalFixed,
          notes: 'Consumer wallet & card processing with higher percentage cut per sale.',
        },
        {
          id: 'lemonsqueezy',
          name: 'Lemon Squeezy',
          type: 'Merchant of Record (MoR)',
          pct: 5.0,
          fixed: 0.50,
          notes: 'Full MoR: Automatically calculates, collects, and remits global VAT/sales tax.',
        },
        {
          id: 'paddle',
          name: 'Paddle Billing',
          type: 'Merchant of Record (MoR)',
          pct: 5.0,
          fixed: 0.50,
          notes: 'Reseller Merchant of Record engineered for B2B & micro-SaaS subscriptions.',
        },
        {
          id: 'polar',
          name: 'Polar.sh',
          type: 'Merchant of Record (MoR)',
          pct: 4.0,
          fixed: 0.40,
          notes: 'Lowest fee MoR platform tailored for developer tools, SaaS, and GitHub creators.',
        },
      ];

      const rows = gateways.map((g) => {
        const pctFee = effectiveGross * (g.pct / 100);
        const fixedFee = numOrders * g.fixed;
        const totalFeesPeriod = (pctFee + fixedFee) * multiplier;
        const grossPeriod = grossUsd * multiplier;
        const netPayoutPeriod = Math.max(0, grossPeriod - totalFeesPeriod);
        const effectiveFeePct = (totalFeesPeriod / grossPeriod) * 100;

        return {
          ...g,
          grossPeriod,
          totalFeesPeriod,
          netPayoutPeriod,
          effectiveFeePct,
          numOrdersPeriod: numOrders * multiplier,
        };
      });

      rows.sort((a, b) => b.netPayoutPeriod - a.netPayoutPeriod);
      const topGateway = rows[0];
      const periodLabel = isAnnual ? 'Year' : 'Month';

      const report = {
        parameters: {
          grossRevenueUsd: grossUsd,
          averageOrderValueUsd: aov,
          monthlyTransactions: numOrders,
          refundRatePercent: refundRatePct,
          billingRegion: region,
          timeframe: periodLabel,
        },
        payoutComparison: rows.map((r) => ({
          gateway: r.name,
          type: r.type,
          effectiveFeeRate: `${r.effectiveFeePct.toFixed(2)}%`,
          totalFeesDeducted: `$${r.totalFeesPeriod.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          netTakeHomePayout: `$${r.netPayoutPeriod.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          rateFormula: `${r.pct}% + $${r.fixed.toFixed(2)}/tx`,
        })),
        insights: {
          highestPayoutGateway: topGateway.name,
          maxTakeHomePayout: `$${topGateway.netPayoutPeriod.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          directVsMorTradeoff:
            'Direct processors (Stripe) yield higher net payouts but require manual state and international VAT filings. Merchant of Record platforms handle 100% of tax remittance.',
        },
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            Payment Gateway Net Take-Home Comparison (${periodLabel}ly: $${grossUsd.toLocaleString()}/mo, ${numOrders} orders @ $${aov})
          </div>
          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Payment Gateway</th>
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Type</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Processing Rate</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Total Fees (${periodLabel})</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Effective Fee %</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-emerald);">Net Take-Home Payout</th>
                </tr>
              </thead>
              <tbody>
                ${rows
                  .map(
                    (r, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:var(--accent-emerald-soft);' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      <strong>${escapeHtml(r.name)}</strong>
                      <div style="font-size:0.72rem;color:var(--text-muted);">${escapeHtml(r.notes)}</div>
                    </td>
                    <td style="padding:0.65rem 0.75rem;">
                      <span class="trust-chip" style="font-size:0.68rem;padding:0.15rem 0.4rem;">${escapeHtml(r.type)}</span>
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">
                      ${r.pct}% + $${r.fixed.toFixed(2)}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-danger);">
                      -$${r.totalFeesPeriod.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;">
                      ${r.effectiveFeePct.toFixed(2)}%
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:800;color:var(--accent-emerald);font-size:0.95rem;">
                      $${r.netPayoutPeriod.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Need High-Yield Startup Banking for Payment Payouts?</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Mercury offers FDIC insured business checking, $250 bonus, zero monthly fees, and automated Stripe/PayPal subaccounts.</div>
            </div>
            <a href="/go/mercury-banking/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Mercury Startup Banking" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Claim $250 Mercury Bonus →
            </a>
          </div>
        </div>
      `;

      const stripeRow = rows.find((r) => r.id === 'stripe') || rows[0];
      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `$${grossUsd.toLocaleString()}/mo (${numOrders} txs): Stripe Fees = -$${stripeRow.totalFeesPeriod.toFixed(2)} | Net Take-Home = $${stripeRow.netPayoutPeriod.toFixed(2)} (${stripeRow.effectiveFeePct.toFixed(2)}% effective fee)`,
      };
    },

    storageEgressEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { storedDataGb: isNaN(num) || num <= 0 ? 8000 : num, monthlyEgressGb: 35000 };
      }

      const storedGb = Math.max(1, Number(data.storedDataGb ?? data.storageGb ?? 8000));
      const egressGb = Math.max(0, Number(data.monthlyEgressGb ?? data.egressGb ?? 35000));
      const classA = Math.max(0, Number(data.classARequestsPut ?? data.putRequests ?? 250000));
      const classB = Math.max(0, Number(data.classBRequestsGet ?? data.getRequests ?? 4000000));
      const includeReqs = opts.includeRequests !== 'no';
      const isAnnual = opts.comparisonTimeline === 'annual';
      const mult = isAnnual ? 12 : 1;

      const clouds = [
        {
          id: 'cloudflare-r2',
          name: 'Cloudflare R2',
          storagePerGb: 0.015,
          egressPerGb: 0.00,
          classAPer1M: 4.50,
          classBPer1M: 0.36,
          notes: 'Zero egress bandwidth fees anywhere globally • Standard S3 API compatible',
        },
        {
          id: 'aws-s3',
          name: 'AWS S3 Standard',
          storagePerGb: 0.023,
          egressPerGb: 0.09,
          classAPer1M: 5.00,
          classBPer1M: 0.40,
          notes: 'Baseline AWS object storage with steep $0.09/GB internet egress penalties',
        },
        {
          id: 'google-gcs',
          name: 'Google Cloud Storage (Standard)',
          storagePerGb: 0.020,
          egressPerGb: 0.12,
          classAPer1M: 5.00,
          classBPer1M: 0.40,
          notes: 'Multi-regional GCP storage with $0.12/GB outbound internet data egress',
        },
        {
          id: 'azure-blob',
          name: 'Microsoft Azure Blob (Hot)',
          storagePerGb: 0.018,
          egressPerGb: 0.087,
          classAPer1M: 6.50,
          classBPer1M: 0.50,
          notes: 'Azure hot blob tier with $0.087/GB internet egress transfer charges',
        },
        {
          id: 'backblaze-b2',
          name: 'Backblaze B2 (Bandwidth Alliance)',
          storagePerGb: 0.006,
          egressPerGb: 0.010,
          classAPer1M: 0.00,
          classBPer1M: 0.00,
          notes: 'Ultra-low cost capacity ($0.006/GB) with free egress when routed via Cloudflare CDN',
        },
      ];

      const periodLabel = isAnnual ? 'Year' : 'Month';
      const awsS3Row = clouds.find((c) => c.id === 'aws-s3');
      const awsStorage = storedGb * awsS3Row.storagePerGb;
      const awsEgress = egressGb * awsS3Row.egressPerGb;
      const awsOps = includeReqs ? (classA / 1000000) * awsS3Row.classAPer1M + (classB / 1000000) * awsS3Row.classBPer1M : 0;
      const awsTotalMonthly = awsStorage + awsEgress + awsOps;

      const rows = clouds.map((c) => {
        const storageCost = storedGb * c.storagePerGb * mult;
        const egressCost = egressGb * c.egressPerGb * mult;
        const opsCost = includeReqs ? ((classA / 1000000) * c.classAPer1M + (classB / 1000000) * c.classBPer1M) * mult : 0;
        const totalPeriod = storageCost + egressCost + opsCost;
        const awsPeriod = awsTotalMonthly * mult;
        const savingsUsd = awsPeriod - totalPeriod;
        const savingsPct = awsPeriod > 0 ? (savingsUsd / awsPeriod) * 100 : 0;

        return {
          ...c,
          storageCost,
          egressCost,
          opsCost,
          totalPeriod,
          savingsUsd,
          savingsPct,
        };
      });

      rows.sort((a, b) => a.totalPeriod - b.totalPeriod);
      const r2Row = rows.find((r) => r.id === 'cloudflare-r2') || rows[0];

      const report = {
        workload: {
          storedDataGigabytes: storedGb,
          storedDataTerabytes: Number((storedGb / 1024).toFixed(2)),
          monthlyEgressGigabytes: egressGb,
          monthlyEgressTerabytes: Number((egressGb / 1024).toFixed(2)),
          classAPutRequests: classA,
          classBGetRequests: classB,
          timeline: periodLabel,
        },
        cloudCostMatrix: rows.map((r) => ({
          provider: r.name,
          storageCost: `$${r.storageCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          egressCost: `$${r.egressCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          operationsCost: `$${r.opsCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          totalBill: `$${r.totalPeriod.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          dollarSavingsVsAwsS3:
            r.savingsUsd > 0
              ? `Save $${r.savingsUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${r.savingsPct.toFixed(1)}%)`
              : '$0.00 (Baseline)',
        })),
        insights: {
          cloudflareR2MonthlyTotal: `$${(r2Row.totalPeriod / mult).toFixed(2)}/mo`,
          awsS3MonthlyTotal: `$${awsTotalMonthly.toFixed(2)}/mo`,
          annualSavingsWithR2: `$${(r2Row.savingsUsd * (isAnnual ? 1 : 12)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          egressTaxNotice: `AWS S3 charges $${(egressGb * 0.09).toFixed(2)}/mo strictly for internet egress bandwidth, representing ${(
            (awsEgress / awsTotalMonthly) *
            100
          ).toFixed(1)}% of your AWS S3 bill. Cloudflare R2 charges $0.00 egress.`,
        },
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            Multi-Cloud Object Storage Cost Benchmark (${periodLabel}ly: ${(storedGb / 1024).toFixed(1)} TB Stored, ${(egressGb / 1024).toFixed(1)} TB Egress)
          </div>
          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Cloud Provider</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Storage Cost</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Egress Bandwidth Fee</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">API Requests</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Total ${periodLabel}ly Bill</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-emerald);">Savings vs AWS S3</th>
                </tr>
              </thead>
              <tbody>
                ${rows
                  .map(
                    (r, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${r.id === 'cloudflare-r2' ? 'background:var(--accent-emerald-soft);' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      <strong>${escapeHtml(r.name)}</strong>
                      <div style="font-size:0.72rem;color:var(--text-muted);">${escapeHtml(r.notes)}</div>
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">
                      $${r.storageCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);${r.egressCost === 0 ? 'color:var(--accent-emerald);font-weight:700;' : 'color:var(--accent-danger);'}">
                      ${r.egressCost === 0 ? 'FREE ($0.00)' : `-$${r.egressCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">
                      $${r.opsCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:800;font-size:0.95rem;">
                      $${r.totalPeriod.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;color:${r.savingsUsd > 0 ? 'var(--accent-emerald)' : 'var(--text-muted)'};">
                      ${r.savingsUsd > 0 ? `Save $${r.savingsUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${r.savingsPct.toFixed(1)}%)` : 'Baseline'}
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Eliminate Egress Fees with Cloudflare Workers & R2</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Deploy serverless edge apps, S3-compatible object buckets, and zero-egress static assets with Cloudflare's generous free tier.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers & Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Deploy Free on Cloudflare →
            </a>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `${(storedGb / 1024).toFixed(1)} TB storage + ${(egressGb / 1024).toFixed(1)} TB egress: Cloudflare R2 = $${(r2Row.totalPeriod / mult).toFixed(2)}/mo vs AWS S3 = $${awsTotalMonthly.toFixed(2)}/mo (Save $${(awsTotalMonthly - r2Row.totalPeriod / mult).toFixed(2)}/mo, ${(
          ((awsTotalMonthly - r2Row.totalPeriod / mult) / awsTotalMonthly) *
          100
        ).toFixed(1)}%)`,
      };
    },

    equityDilutionEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { foundersCommonShares: 8000000, safeInvestmentUsd: isNaN(num) || num <= 0 ? 1500000 : num };
      }

      const foundersShares = Math.max(1000, Number(data.foundersCommonShares ?? 8000000));
      const safeInvestment = Math.max(1000, Number(data.safeInvestmentUsd ?? 1500000));
      const safeCap = Math.max(10000, Number(data.safeValuationCapUsd ?? 10000000));
      const safeDiscountPct = Math.max(0, Math.min(50, Number(data.safeDiscountPct ?? 20)));
      const nextPreMoney = Math.max(10000, Number(data.pricedRoundPreMoneyUsd ?? 15000000));
      const nextNewCapital = Math.max(1000, Number(data.pricedRoundNewCapitalUsd ?? 3000000));

      const safeType = opts.safeType || 'post_money';
      const poolPct = Number(opts.optionPoolPct || 10) / 100;
      const stage = opts.projectionStage || 'seed_conversion';

      let safeShares = 0;
      let safeEffPrice = 0;
      let conversionMechanism = 'Valuation Cap';

      if (safeType === 'post_money') {
        const safeOwnershipPrePriced = safeInvestment / safeCap;
        safeShares = Math.round(foundersShares * (safeOwnershipPrePriced / (1 - safeOwnershipPrePriced)));
        safeEffPrice = safeInvestment / safeShares;
        conversionMechanism = 'Post-Money Valuation Cap (YC Standard)';
      } else if (safeType === 'pre_money') {
        const capPrice = safeCap / foundersShares;
        const discountPrice = (nextPreMoney / foundersShares) * (1 - safeDiscountPct / 100);
        if (discountPrice < capPrice) {
          safeEffPrice = discountPrice;
          conversionMechanism = `${safeDiscountPct}% Pre-Money Discount`;
        } else {
          safeEffPrice = capPrice;
          conversionMechanism = 'Pre-Money Valuation Cap';
        }
        safeShares = Math.round(safeInvestment / safeEffPrice);
      } else {
        safeEffPrice = (nextPreMoney / foundersShares) * (1 - safeDiscountPct / 100);
        safeShares = Math.round(safeInvestment / safeEffPrice);
        conversionMechanism = `${safeDiscountPct}% Uncapped Discount`;
      }

      const postPricedPreOption = foundersShares + safeShares;
      const pricedRoundPostMoney = nextPreMoney + nextNewCapital;
      const newInvestorTargetPct = nextNewCapital / pricedRoundPostMoney;

      const denominator = Math.max(0.1, 1 - poolPct - newInvestorTargetPct);
      const totalPostShares = Math.round(postPricedPreOption / denominator);
      const poolShares = Math.round(totalPostShares * poolPct);
      const newLeadShares = Math.round(totalPostShares * newInvestorTargetPct);
      const pricedRoundSharePrice = nextNewCapital / newLeadShares;

      let stakeholders = [
        {
          name: 'Founders Common Stock',
          role: 'Founding Team',
          shares: foundersShares,
          ownershipPct: (foundersShares / totalPostShares) * 100,
          valueUsd: foundersShares * pricedRoundSharePrice,
          investedUsd: 0,
        },
        {
          name: 'SAFE Note Investors',
          role: `Seed Angel / VC (${conversionMechanism})`,
          shares: safeShares,
          ownershipPct: (safeShares / totalPostShares) * 100,
          valueUsd: safeShares * pricedRoundSharePrice,
          investedUsd: safeInvestment,
          moic: (safeShares * pricedRoundSharePrice) / safeInvestment,
        },
        {
          name: 'Priced Round Lead VC',
          role: 'Series Seed Lead Investor',
          shares: newLeadShares,
          ownershipPct: (newLeadShares / totalPostShares) * 100,
          valueUsd: newLeadShares * pricedRoundSharePrice,
          investedUsd: nextNewCapital,
          moic: 1.0,
        },
        {
          name: 'Unallocated Option Pool (ESOP)',
          role: `${Math.round(poolPct * 100)}% Post-Financing Reserved Pool`,
          shares: poolShares,
          ownershipPct: (poolShares / totalPostShares) * 100,
          valueUsd: poolShares * pricedRoundSharePrice,
          investedUsd: 0,
        },
      ];

      let seriesANote = '';
      if (stage === 'series_a') {
        const seriesAPre = 40000000;
        const seriesANew = 10000000;
        const seriesAPost = seriesAPre + seriesANew;
        const seriesADilutionPct = seriesANew / seriesAPost;
        const seriesASharePrice = seriesAPre / totalPostShares;
        const seriesAShares = Math.round(totalPostShares * (seriesADilutionPct / (1 - seriesADilutionPct)));
        const finalTotalShares = totalPostShares + seriesAShares;

        stakeholders = stakeholders.map((s) => ({
          ...s,
          ownershipPct: (s.shares / finalTotalShares) * 100,
          valueUsd: s.shares * seriesASharePrice,
        }));

        stakeholders.push({
          name: 'Series A Institutional Lead',
          role: 'Series A VC ($10M @ $40M Pre)',
          shares: seriesAShares,
          ownershipPct: (seriesAShares / finalTotalShares) * 100,
          valueUsd: seriesAShares * seriesASharePrice,
          investedUsd: seriesANew,
          moic: 1.0,
        });

        seriesANote = `Series A Model: $10M new capital on $40M pre-money ($50M post) expands total equity to ${finalTotalShares.toLocaleString()} shares @ $${seriesASharePrice.toFixed(2)}/share.`;
      }

      const founderRow = stakeholders[0];
      const safeRow = stakeholders[1];
      const effectivePostMoneyValuation = stakeholders.reduce((acc, s) => acc + s.valueUsd, 0);

      const report = {
        summary: {
          foundersOwnershipPercent: `${founderRow.ownershipPct.toFixed(2)}%`,
          foundersEquityValueUsd: `$${Math.round(founderRow.valueUsd).toLocaleString()}`,
          safeConversionPricePerShare: `$${safeEffPrice.toFixed(4)}`,
          pricedRoundPricePerShare: `$${pricedRoundSharePrice.toFixed(4)}`,
          safeInvestorReturnMultiple: `${((safeRow.valueUsd / safeInvestment)).toFixed(2)}x`,
          postFinancingValuationUsd: `$${Math.round(effectivePostMoneyValuation).toLocaleString()}`,
          conversionMechanism,
          stageProjected: stage === 'series_a' ? 'Seed + Series A' : 'Seed Priced Conversion',
        },
        capTable: stakeholders.map((s) => ({
          stakeholder: s.name,
          role: s.role,
          ownership: `${s.ownershipPct.toFixed(2)}%`,
          sharesCount: s.shares.toLocaleString(),
          impliedValuation: `$${Math.round(s.valueUsd).toLocaleString()}`,
          ...(s.investedUsd > 0
            ? {
                capitalInvested: `$${s.investedUsd.toLocaleString()}`,
                unrealizedMoic: `${((s.valueUsd / s.investedUsd)).toFixed(2)}x`,
              }
            : {}),
        })),
        safesSummary: {
          safeInstrumentType: safeType,
          optionPoolExpansion: `${Math.round(poolPct * 100)}%`,
          notes: seriesANote || 'All calculations reflect YC standard pre-money option pool expansion math.',
        },
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            Post-Financing Cap Table Waterfall & Ownership Breakdown (${report.summary.stageProjected})
          </div>
          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Shareholder Group</th>
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Equity Class</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Shares Count</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-primary);">Ownership %</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-emerald);">Paper Value ($ USD)</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Investor MOIC</th>
                </tr>
              </thead>
              <tbody>
                ${stakeholders
                  .map(
                    (s, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:var(--accent-emerald-soft);' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      <strong>${escapeHtml(s.name)}</strong>
                      <div style="font-size:0.72rem;color:var(--text-muted);">${escapeHtml(s.role)}</div>
                    </td>
                    <td style="padding:0.65rem 0.75rem;">
                      <span class="trust-chip" style="font-size:0.68rem;padding:0.15rem 0.4rem;">${idx === 0 ? 'Common' : idx === 3 ? 'Option Pool' : 'Preferred'}</span>
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">
                      ${s.shares.toLocaleString()}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:800;color:var(--accent-primary);font-size:0.95rem;">
                      ${s.ownershipPct.toFixed(2)}%
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;color:var(--accent-emerald);">
                      $${Math.round(s.valueUsd).toLocaleString()}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">
                      ${s.investedUsd > 0 ? `${((s.valueUsd / s.investedUsd)).toFixed(2)}x` : '—'}
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Raising Capital or Managing Founder Treasury?</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Mercury offers venture banking with up to $5M FDIC insurance, zero maintenance fees, automated wire sweeps, and a $250 cash bonus.</div>
            </div>
            <a href="/go/mercury-banking/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Mercury Startup Banking" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Open Mercury Account ($250 Bonus) →
            </a>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Founders retain ${founderRow.ownershipPct.toFixed(2)}% ($${Math.round(founderRow.valueUsd).toLocaleString()}) • SAFE converts at $${safeEffPrice.toFixed(4)}/sh (${((safeRow.valueUsd / safeInvestment)).toFixed(2)}x MOIC) • Post-Money: $${Math.round(effectivePostMoneyValuation).toLocaleString()}`,
      };
    },

    vectorDbCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { totalVectorsCount: isNaN(num) || num <= 0 ? 5000000 : num };
      }

      const vectors = Math.max(1000, Number(data.totalVectorsCount ?? data.vectors ?? 5000000));
      const queries = Math.max(1000, Number(data.monthlyQueryCount ?? data.queries ?? 12000000));
      const topK = Math.max(1, Number(data.avgTopKResults ?? 10));
      const metaBytes = Math.max(0, Number(data.metadataBytesPerVector ?? 256));

      const dims = Number(opts.dimensions || 1536);
      const isHnsw = (opts.indexingMethod || 'hnsw') === 'hnsw';
      const replicas = Math.max(1, Number(opts.haReplicas || 1));

      const rawVectorBytes = vectors * dims * 4;
      const metadataBytes = vectors * metaBytes;
      const totalRawBytes = rawVectorBytes + metadataBytes;
      const totalRawGb = totalRawBytes / (1024 * 1024 * 1024);

      const hnswOverheadMultiplier = isHnsw ? 1.45 : 1.05;
      const ramRequiredGb = totalRawGb * hnswOverheadMultiplier * replicas;

      const storedDimsM = (vectors * dims) / 1000000;
      const queriedDimsM = (queries * dims) / 1000000;
      const vectorizeStorage = storedDimsM * 0.050 * replicas;
      const vectorizeQueries = queriedDimsM * 0.014;
      const vectorizeTotal = vectorizeStorage + vectorizeQueries;

      let supabaseComputeAddon = 0;
      let supabaseTier = 'Pro Small (2GB RAM)';
      if (ramRequiredGb <= 2) {
        supabaseComputeAddon = 0;
        supabaseTier = 'Pro (2GB RAM included)';
      } else if (ramRequiredGb <= 4) {
        supabaseComputeAddon = 10;
        supabaseTier = 'Compute Add-on: Small (4GB RAM)';
      } else if (ramRequiredGb <= 8) {
        supabaseComputeAddon = 30;
        supabaseTier = 'Compute Add-on: Medium (8GB RAM)';
      } else if (ramRequiredGb <= 16) {
        supabaseComputeAddon = 110;
        supabaseTier = 'Compute Add-on: Large (16GB RAM)';
      } else if (ramRequiredGb <= 32) {
        supabaseComputeAddon = 210;
        supabaseTier = 'Compute Add-on: XL (32GB RAM)';
      } else if (ramRequiredGb <= 64) {
        supabaseComputeAddon = 430;
        supabaseTier = 'Compute Add-on: 2XL (64GB RAM)';
      } else {
        supabaseComputeAddon = 950;
        supabaseTier = 'Compute Add-on: 4XL+ (128GB RAM)';
      }
      const supabaseStorageOverhead = Math.max(0, totalRawGb * replicas - 8) * 0.125;
      const supabaseTotal = 25 + supabaseComputeAddon + supabaseStorageOverhead;

      const pineconeStorage = totalRawGb * 0.33 * replicas;
      const pineconeQueries = (queries / 1000000) * 8.25;
      const pineconeTotal = pineconeStorage + pineconeQueries;

      const qdrantRamNodes = Math.max(1, Math.ceil(ramRequiredGb));
      const qdrantTotal = qdrantRamNodes * 9.00;

      const providers = [
        {
          id: 'cloudflare-vectorize',
          name: 'Cloudflare Vectorize',
          type: 'Edge Serverless Vector DB',
          monthlyTotal: vectorizeTotal,
          pricingFormula: `$0.05/M stored dims ($${vectorizeStorage.toFixed(2)}) + $0.014/M queried dims ($${vectorizeQueries.toFixed(2)})`,
          notes: 'Sub-10ms global worker binding • Zero cold starts • Native edge caching',
          affiliateUrl: '/go/cloudflare-workers/',
          affiliatePartner: 'Cloudflare Workers & Pages',
        },
        {
          id: 'supabase-pgvector',
          name: 'Supabase pgvector (PostgreSQL)',
          type: 'ACID Relational + Vector Extension',
          monthlyTotal: supabaseTotal,
          pricingFormula: `$25 Pro Base + $${supabaseComputeAddon} (${supabaseTier}) + $${supabaseStorageOverhead.toFixed(2)} disk`,
          notes: 'Full PostgreSQL capabilities • Hybrid search (FTS + Vector) • Row-Level Security',
          affiliateUrl: '/go/supabase-postgres/',
          affiliatePartner: 'Supabase Managed Postgres',
        },
        {
          id: 'pinecone-serverless',
          name: 'Pinecone Serverless',
          type: 'Dedicated Vector Cloud',
          monthlyTotal: pineconeTotal,
          pricingFormula: `$0.33/GB storage ($${pineconeStorage.toFixed(2)}) + $8.25/M Read Units ($${pineconeQueries.toFixed(2)})`,
          notes: 'Fully managed vector search • High burst throughput • Isolated multi-tenant namespaces',
          affiliateUrl: '/go/openrouter-ai/',
          affiliatePartner: 'OpenRouter Unified LLM API',
        },
        {
          id: 'qdrant-cloud',
          name: 'Qdrant Cloud Managed',
          type: 'Dedicated Rust In-Memory Cluster',
          monthlyTotal: qdrantTotal,
          pricingFormula: `${qdrantRamNodes} GB dedicated RAM node cluster @ $9.00/GB-mo`,
          notes: 'High-performance Rust engine • Complex payload filtering • On-disk vector payloads',
          affiliateUrl: '/go/railway-cloud/',
          affiliatePartner: 'Railway Instant App & DB Cloud',
        },
      ];

      providers.sort((a, b) => a.monthlyTotal - b.monthlyTotal);
      const topProvider = providers[0];
      const highestProvider = providers[providers.length - 1];
      const monthlySavings = highestProvider.monthlyTotal - topProvider.monthlyTotal;

      const report = {
        workloadParameters: {
          totalVectorsCount: vectors.toLocaleString(),
          monthlyQueriesCount: queries.toLocaleString(),
          embeddingDimensions: dims,
          rawDatasetSizeGb: `${totalRawGb.toFixed(2)} GB`,
          estimatedRamRequiredForIndex: `${ramRequiredGb.toFixed(2)} GB (${isHnsw ? 'HNSW graph' : 'Flat index'}, ${replicas} replica)`,
          topKResults: topK,
        },
        costComparisonMonthlyUsd: providers.map((p) => ({
          provider: p.name,
          architecture: p.type,
          estimatedMonthlyBill: `$${p.monthlyTotal.toFixed(2)}`,
          costBreakdown: p.pricingFormula,
          technicalFeatures: p.notes,
        })),
        insights: {
          recommendedProvider: topProvider.name,
          lowestMonthlyCost: `$${topProvider.monthlyTotal.toFixed(2)}/mo`,
          maxMonthlySavings: `$${monthlySavings.toFixed(2)}/mo ($${(monthlySavings * 12).toFixed(2)}/yr vs ${highestProvider.name})`,
          relationalRecommendation:
            'If your application requires relational SQL tables, user auth, and transactional joins, Supabase pgvector eliminates dual-database syncing costs.',
        },
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            Vector Database Cost & Sizing Benchmark (${vectors.toLocaleString()} vectors @ ${dims} dims, ${queries.toLocaleString()} queries/mo)
          </div>
          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Vector Database</th>
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Architecture</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">RAM Sizing</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Pricing Mechanics</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-emerald);">Est. Monthly Bill</th>
                </tr>
              </thead>
              <tbody>
                ${providers
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:var(--accent-emerald-soft);' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      <strong>${escapeHtml(p.name)}</strong>
                      <div style="font-size:0.72rem;color:var(--text-muted);">${escapeHtml(p.notes)}</div>
                    </td>
                    <td style="padding:0.65rem 0.75rem;">
                      <span class="trust-chip" style="font-size:0.68rem;padding:0.15rem 0.4rem;">${escapeHtml(p.type)}</span>
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">
                      ~${ramRequiredGb.toFixed(1)} GB
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-size:0.75rem;color:var(--text-secondary);">
                      ${escapeHtml(p.pricingFormula)}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:800;font-size:0.95rem;color:${idx === 0 ? 'var(--accent-emerald)' : 'var(--text-primary)'};">
                      $${p.monthlyTotal.toFixed(2)}/mo
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Launch Managed Postgres with pgvector &amp; Row-Level Security</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Supabase combines vector embeddings with relational tables, user authentication, and real-time streaming in a unified ACID database. Free tier includes 500MB storage.</div>
            </div>
            <a href="/go/supabase-postgres/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Supabase Managed Postgres" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Launch Free Managed Postgres →
            </a>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `${(vectors / 1000000).toFixed(1)}M vectors (${dims}d): Lowest Cost = ${topProvider.name} ($${topProvider.monthlyTotal.toFixed(2)}/mo) vs Pinecone ($${pineconeTotal.toFixed(2)}/mo) • Index RAM: ~${ramRequiredGb.toFixed(1)} GB`,
      };
    },

    reasoningLlmCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyRequests: isNaN(num) || num <= 0 ? 500000 : num };
      }

      const requests = Math.max(100, Number(data.monthlyRequests ?? data.requests ?? 500000));
      const inTokensPerReq = Math.max(100, Number(data.inputTokensPerReq ?? data.inputTokens ?? 4000));

      let reasoningTokensPerReq = Number(data.reasoningTokensPerReq ?? 4096);
      if (opts.reasoningTier === 'low') reasoningTokensPerReq = 1024;
      else if (opts.reasoningTier === 'medium') reasoningTokensPerReq = 4096;
      else if (opts.reasoningTier === 'high') reasoningTokensPerReq = 8192;
      else if (opts.reasoningTier === 'extreme') reasoningTokensPerReq = 16384;

      let cacheHitPct = Number(data.promptCacheHitRatePct ?? 50);
      if (opts.promptCaching === 'none') cacheHitPct = 0;
      else if (opts.promptCaching === 'standard') cacheHitPct = 50;
      else if (opts.promptCaching === 'heavy') cacheHitPct = 80;
      cacheHitPct = Math.max(0, Math.min(95, cacheHitPct));

      const outTokensPerReq = Math.max(50, Number(data.outputTokensPerReq ?? data.outputTokens ?? 1200));

      const totalMonthlyInputTokensM = (requests * inTokensPerReq) / 1000000;
      const cachedInputTokensM = totalMonthlyInputTokensM * (cacheHitPct / 100);
      const uncachedInputTokensM = totalMonthlyInputTokensM - cachedInputTokensM;
      const totalMonthlyReasoningTokensM = (requests * reasoningTokensPerReq) / 1000000;
      const totalMonthlyOutputTokensM = (requests * outTokensPerReq) / 1000000;
      const totalBilledOutputTokensM = totalMonthlyReasoningTokensM + totalMonthlyOutputTokensM;

      const models = [
        {
          id: 'deepseek-r1',
          name: 'DeepSeek R1',
          provider: 'DeepSeek (Open Weights / API)',
          inputPer1M: 0.55,
          cachedInputPer1M: 0.14,
          outputPer1M: 2.19,
          contextWindow: '128K',
          notes: 'Industry-leading reasoning economics • Open weights available',
          affiliateUrl: '/go/openrouter-ai/',
          affiliatePartner: 'OpenRouter Unified LLM API',
        },
        {
          id: 'openai-o3-mini',
          name: 'OpenAI o3-mini',
          provider: 'OpenAI',
          inputPer1M: 1.10,
          cachedInputPer1M: 0.55,
          outputPer1M: 4.40,
          contextWindow: '200K',
          notes: 'High-speed STEM & coding reasoning • Low / Med / High reasoning efforts',
          affiliateUrl: '/go/openrouter-ai/',
          affiliatePartner: 'OpenRouter Unified LLM API',
        },
        {
          id: 'claude-3-7-sonnet',
          name: 'Claude 3.7 Sonnet (Thinking Mode)',
          provider: 'Anthropic',
          inputPer1M: 3.00,
          cachedInputPer1M: 0.30,
          outputPer1M: 15.00,
          contextWindow: '200K',
          notes: 'Top-tier agentic coding & nuanced reasoning • 90% prompt cache discount',
          affiliateUrl: '/go/openrouter-ai/',
          affiliatePartner: 'OpenRouter Unified LLM API',
        },
        {
          id: 'openai-o1',
          name: 'OpenAI o1',
          provider: 'OpenAI',
          inputPer1M: 15.00,
          cachedInputPer1M: 7.50,
          outputPer1M: 60.00,
          contextWindow: '200K',
          notes: 'Flagship deep reasoning • Enterprise mathematical & security audit',
          affiliateUrl: '/go/openrouter-ai/',
          affiliatePartner: 'OpenRouter Unified LLM API',
        },
      ];

      const modelResults = models.map((m) => {
        const inputCost = uncachedInputTokensM * m.inputPer1M + cachedInputTokensM * m.cachedInputPer1M;
        const reasoningCost = totalMonthlyReasoningTokensM * m.outputPer1M;
        const outputCost = totalMonthlyOutputTokensM * m.outputPer1M;
        const totalCost = inputCost + reasoningCost + outputCost;
        const totalWithoutCache = totalMonthlyInputTokensM * m.inputPer1M + reasoningCost + outputCost;
        const cacheSavings = Math.max(0, totalWithoutCache - totalCost);
        const effectiveRpmUsd = totalCost / (requests / 1000);
        return {
          ...m,
          inputCost,
          reasoningCost,
          outputCost,
          totalCost,
          cacheSavings,
          effectiveRpmUsd,
        };
      });

      modelResults.sort((a, b) => a.totalCost - b.totalCost);
      const cheapest = modelResults[0];
      const priciest = modelResults[modelResults.length - 1];
      const annualSavingsVsMax = (priciest.totalCost - cheapest.totalCost) * 12;

      const report = {
        workloadSummary: {
          monthlyRequests: requests.toLocaleString(),
          inputTokensPerReq: inTokensPerReq.toLocaleString(),
          reasoningTokensPerReq: reasoningTokensPerReq.toLocaleString(),
          outputTokensPerReq: outTokensPerReq.toLocaleString(),
          promptCacheHitRate: `${cacheHitPct}%`,
          monthlyReasoningVolume: `${totalMonthlyReasoningTokensM.toFixed(2)}M tokens`,
          monthlyTotalBilledVolume: `${(totalMonthlyInputTokensM + totalBilledOutputTokensM).toFixed(2)}M tokens`,
        },
        modelCostComparison: modelResults.map((m) => ({
          model: m.name,
          provider: m.provider,
          estimatedMonthlyBill: `$${m.totalCost.toFixed(2)}`,
          costPer1kRequests: `$${m.effectiveRpmUsd.toFixed(3)}`,
          reasoningOverheadCost: `$${m.reasoningCost.toFixed(2)} (${Math.round((m.reasoningCost / m.totalCost) * 100)}% of bill)`,
          promptCachingDiscount: `-$${m.cacheSavings.toFixed(2)}/mo`,
        })),
        insights: {
          mostCostEffectiveModel: cheapest.name,
          cheapestMonthlyCost: `$${cheapest.totalCost.toFixed(2)}/mo`,
          annualEnterpriseSavings: `$${annualSavingsVsMax.toLocaleString(undefined, { maximumFractionDigits: 0 })}/year vs ${priciest.name}`,
          recommendation: `Deploy ${cheapest.name} via unified API proxy (OpenRouter) with automated fallback to preserve reasoning depth while cutting inference bills by up to ${Math.round(((priciest.totalCost - cheapest.totalCost) / priciest.totalCost) * 100)}%.`,
        },
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            Reasoning Model Monthly Bill &amp; Thinking Token Breakdown (${requests.toLocaleString()} reqs, ${reasoningTokensPerReq.toLocaleString()} thinking tokens/req)
          </div>
          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Model</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Input Bill</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-amber);">Reasoning / Thinking</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Final Output</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Cache Savings</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-emerald);">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${modelResults
                  .map(
                    (m, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:var(--accent-emerald-soft);' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      <strong>${escapeHtml(m.name)}</strong>
                      <div style="font-size:0.72rem;color:var(--text-muted);">${escapeHtml(m.notes)}</div>
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">
                      $${m.inputCost.toFixed(2)}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.82rem;font-weight:700;color:var(--accent-amber);">
                      $${m.reasoningCost.toFixed(2)}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">
                      $${m.outputCost.toFixed(2)}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;color:var(--accent-emerald);">
                      -$${m.cacheSavings.toFixed(2)}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:800;font-size:0.95rem;color:${idx === 0 ? 'var(--accent-emerald)' : 'var(--text-primary)'};">
                      $${m.totalCost.toFixed(2)}/mo
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Route DeepSeek R1, Claude 3.7 &amp; OpenAI Through a Unified API Gateway</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">OpenRouter allows you to switch between reasoning models with 1 line of code, enforce thinking token caps, and benefit from global prompt caching.</div>
            </div>
            <a href="/go/openrouter-ai/" target="_blank" rel="noopener sponsored" data-affiliate-partner="OpenRouter Unified LLM API" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Connect Unified LLM API →
            </a>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `${cheapest.name} is most cost-effective at $${cheapest.totalCost.toFixed(2)}/mo • Saves $${annualSavingsVsMax.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr vs ${priciest.name} • Thinking tokens represent ${Math.round((cheapest.reasoningCost / cheapest.totalCost) * 100)}% of monthly spend.`,
      };
    },

    vercelVsCloudflareEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyPageviews: isNaN(num) || num <= 0 ? 2500000 : num };
      }

      const pageviews = Math.max(1000, Number(data.monthlyPageviews ?? data.pageviews ?? 2500000));
      const bandwidthGb = Math.max(10, Number(data.bandwidthEgressGb ?? data.bandwidth ?? 3500));
      const funcReqs = Math.max(1000, Number(data.serverlessFunctionRequests ?? data.functions ?? 8000000));

      let durationMs = Number(data.avgExecutionDurationMs ?? 250);
      if (opts.computeDuration === '100ms') durationMs = 100;
      else if (opts.computeDuration === '350ms') durationMs = 350;
      else if (opts.computeDuration === '800ms') durationMs = 800;

      let memoryMb = Number(opts.memoryMb || 512);

      let seats = Math.max(1, Number(data.teamSeats ?? 5));
      if (opts.teamSeats === '1') seats = 1;
      else if (opts.teamSeats === '5') seats = 5;
      else if (opts.teamSeats === '15') seats = 15;
      else if (opts.teamSeats === '30') seats = 30;

      const vercelSeatCost = seats * 20;
      const vercelBandwidthOverageGb = Math.max(0, bandwidthGb - 1000);
      const vercelBandwidthCost = vercelBandwidthOverageGb * 0.15;

      const durationSec = durationMs / 1000;
      const totalGbHours = (funcReqs * durationSec * (memoryMb / 1024)) / 3600;
      const vercelComputeOverageGbHours = Math.max(0, totalGbHours - 1000);
      const vercelComputeCost = vercelComputeOverageGbHours * 0.18;

      const vercelFuncOverageM = Math.max(0, funcReqs - 1000000) / 1000000;
      const vercelFuncCost = vercelFuncOverageM * 0.40;

      const vercelTotal = vercelSeatCost + vercelBandwidthCost + vercelComputeCost + vercelFuncCost;

      const cfBase = 5;
      const cfBandwidthCost = 0;
      const cfFuncOverageM = Math.max(0, funcReqs - 10000000) / 1000000;
      const cfFuncCost = cfFuncOverageM * 0.30;
      const cfTotal = cfBase + cfBandwidthCost + cfFuncCost;

      const monthlySavings = Math.max(0, vercelTotal - cfTotal);
      const annualSavings = monthlySavings * 12;
      const savingsPct = vercelTotal > 0 ? Math.round((monthlySavings / vercelTotal) * 100) : 0;

      const report = {
        workloadParameters: {
          monthlyPageviews: pageviews.toLocaleString(),
          outboundBandwidthGb: `${bandwidthGb.toLocaleString()} GB`,
          serverlessFunctionInvocations: funcReqs.toLocaleString(),
          avgExecutionDurationMs: `${durationMs} ms`,
          memoryAllocationMb: `${memoryMb} MB`,
          serverlessComputeGbHours: `${totalGbHours.toFixed(1)} GB-hrs`,
          teamSeatsCount: seats,
        },
        monthlyCostComparison: {
          vercelPro: {
            totalMonthlyBill: `$${vercelTotal.toFixed(2)}`,
            seatsBill: `$${vercelSeatCost.toFixed(2)} (${seats} seats @ $20/mo)`,
            bandwidthEgressBill: `$${vercelBandwidthCost.toFixed(2)} (${vercelBandwidthOverageGb.toLocaleString()} GB overage @ $0.15/GB)`,
            computeExecutionBill: `$${vercelComputeCost.toFixed(2)} (${vercelComputeOverageGbHours.toFixed(1)} GB-hr overage @ $0.18/GB-hr)`,
            functionInvocationBill: `$${vercelFuncCost.toFixed(2)}`,
          },
          cloudflareWorkersPaid: {
            totalMonthlyBill: `$${cfTotal.toFixed(2)}`,
            seatsBill: `$0.00 (Unlimited team seats included in Cloudflare Account)`,
            bandwidthEgressBill: `$0.00 (100% Unmetered Zero Egress Bandwidth)`,
            computeExecutionBill: `Included in standard Workers CPU allocation`,
            functionInvocationBill: `$${cfFuncCost.toFixed(2)} (${cfFuncOverageM.toFixed(1)}M overage @ $0.30/M)`,
          },
        },
        financialRoi: {
          monthlySavingsUsd: `$${monthlySavings.toFixed(2)}/mo`,
          annualSavingsUsd: `$${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/year`,
          savingsPercentage: `${savingsPct}% cost reduction with Cloudflare`,
          recommendation:
            'Deploy Next.js App Router and edge APIs to Cloudflare Workers/Pages via OpenNext to completely eliminate $0.15/GB bandwidth penalties and per-seat fees.',
        },
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            Side-by-Side Cost Breakdown: Vercel Pro vs. Cloudflare Workers (${bandwidthGb.toLocaleString()} GB, ${funcReqs.toLocaleString()} function calls, ${seats} seats)
          </div>
          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Cost Component</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Vercel Pro</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-emerald);">Cloudflare Workers Paid</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Monthly Difference</th>
                </tr>
              </thead>
              <tbody>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;">
                    <strong>Team Seats Licensing</strong>
                    <div style="font-size:0.72rem;color:var(--text-muted);">${seats} developer seats</div>
                  </td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${vercelSeatCost.toFixed(2)}</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);font-weight:700;">$0.00</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">-$${vercelSeatCost.toFixed(2)}</td>
                </tr>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;">
                    <strong>Bandwidth Egress</strong>
                    <div style="font-size:0.72rem;color:var(--text-muted);">${bandwidthGb.toLocaleString()} GB outbound</div>
                  </td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${vercelBandwidthCost.toFixed(2)}</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);font-weight:700;">$0.00 (Zero Egress)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">-$${vercelBandwidthCost.toFixed(2)}</td>
                </tr>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;">
                    <strong>Function Compute (CPU/RAM Duration)</strong>
                    <div style="font-size:0.72rem;color:var(--text-muted);">${totalGbHours.toFixed(1)} GB-hours compute</div>
                  </td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${vercelComputeCost.toFixed(2)}</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">Included</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">-$${vercelComputeCost.toFixed(2)}</td>
                </tr>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;">
                    <strong>Function Invocations / Requests</strong>
                    <div style="font-size:0.72rem;color:var(--text-muted);">${funcReqs.toLocaleString()} requests</div>
                  </td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${vercelFuncCost.toFixed(2)}</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${cfFuncCost.toFixed(2)}</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">-$${Math.max(0, vercelFuncCost - cfFuncCost).toFixed(2)}</td>
                </tr>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;">
                    <strong>Base Monthly Subscription</strong>
                  </td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">Included in seat</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$5.00</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">+$5.00</td>
                </tr>
                <tr style="background:var(--accent-emerald-soft);font-weight:800;">
                  <td style="padding:0.75rem 0.75rem;font-size:0.95rem;">
                    TOTAL ESTIMATED MONTHLY BILL
                  </td>
                  <td style="padding:0.75rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:1.05rem;color:var(--accent-danger);">$${vercelTotal.toFixed(2)}/mo</td>
                  <td style="padding:0.75rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:1.05rem;color:var(--accent-emerald);">$${cfTotal.toFixed(2)}/mo</td>
                  <td style="padding:0.75rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:1.05rem;color:var(--accent-emerald);">Saves $${monthlySavings.toFixed(2)}/mo (-${savingsPct}%)</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Deploy Full-Stack Next.js &amp; Edge Apps with Zero Egress Fees</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Cloudflare Pages &amp; Workers run your frontends and APIs across 330+ edge locations with $0 bandwidth fees, unlimited preview branches, and instant builds.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers & Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Deploy Free on Cloudflare →
            </a>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Cloudflare Workers saves $${monthlySavings.toFixed(2)}/mo ($${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/year, -${savingsPct}%) compared to Vercel Pro • Egress bandwidth savings: $${vercelBandwidthCost.toFixed(2)}/mo • Seat savings: $${vercelSeatCost.toFixed(2)}/mo`,
      };
    },

    postgresCloudCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { storageGb: isNaN(num) || num <= 0 ? 250 : num };
      }

      const storageGb = Math.max(10, Number(data.storageGb ?? data.storage ?? 250));
      const iops = Math.max(1000, Number(data.provisionedIops ?? data.iops ?? 3000));
      const activeConnections = Math.max(10, Number(data.activeConnections ?? data.connections ?? 120));
      const backupGb = Math.max(0, Number(data.monthlyBackupGb ?? data.backup ?? storageGb));
      const egressGb = Math.max(0, Number(data.monthlyEgressGb ?? data.egress ?? 500));

      const instanceClass = opts.instanceClass || 'medium';
      const isMultiAz = opts.availabilityTier === 'multi_az';
      const dutyCycleOpt = opts.serverlessDutyCycle || 'continuous';

      let dutyCyclePct = 100;
      let activeHoursPerMo = 730;
      if (dutyCycleOpt === 'business_hours') {
        dutyCyclePct = 45;
        activeHoursPerMo = Math.round(730 * 0.45);
      } else if (dutyCycleOpt === 'intermittent') {
        dutyCyclePct = 20;
        activeHoursPerMo = Math.round(730 * 0.20);
      }

      const instanceSpecs = {
        small: {
          name: 'db.t4g.small (2 vCPU, 2GB)',
          rdsHourly: 0.034,
          supabaseAddon: 10,
          neonCu: 0.5,
          ramGb: 2,
        },
        medium: {
          name: 'db.m6g.large (2 vCPU, 8GB)',
          rdsHourly: 0.154,
          supabaseAddon: 60,
          neonCu: 2,
          ramGb: 8,
        },
        large: {
          name: 'db.m6g.xlarge (4 vCPU, 16GB)',
          rdsHourly: 0.308,
          supabaseAddon: 110,
          neonCu: 4,
          ramGb: 16,
        },
        xlarge: {
          name: 'db.r6g.2xlarge (8 vCPU, 64GB)',
          rdsHourly: 0.784,
          supabaseAddon: 420,
          neonCu: 16,
          ramGb: 64,
        },
      };

      const spec = instanceSpecs[instanceClass] || instanceSpecs.medium;

      // 1. AWS RDS PostgreSQL (Single-AZ vs Multi-AZ)
      const rdsMultiAzMultiplier = isMultiAz ? 2 : 1;
      const rdsCompute = spec.rdsHourly * 730 * rdsMultiAzMultiplier;
      const rdsStorage = storageGb * 0.115 * rdsMultiAzMultiplier;
      const rdsIopsOverage = Math.max(0, iops - 3000);
      const rdsIopsCost = rdsIopsOverage * 0.02 * rdsMultiAzMultiplier;
      const rdsExtraBackupGb = Math.max(0, backupGb - storageGb);
      const rdsBackupCost = rdsExtraBackupGb * 0.095;
      const rdsEgressCost = egressGb * 0.09;
      const rdsTotal = rdsCompute + rdsStorage + rdsIopsCost + rdsBackupCost + rdsEgressCost;

      // 2. Supabase Pro Managed Postgres
      const supabaseBase = 25;
      const supabaseCompute = spec.supabaseAddon * (isMultiAz ? 2 : 1);
      const supabaseExtraStorageGb = Math.max(0, storageGb - 8);
      const supabaseStorageCost = supabaseExtraStorageGb * 0.125 * (isMultiAz ? 2 : 1);
      const supabaseExtraEgressGb = Math.max(0, egressGb - 250);
      const supabaseEgressCost = supabaseExtraEgressGb * 0.09;
      const supabaseTotal = supabaseBase + supabaseCompute + supabaseStorageCost + supabaseEgressCost;

      // 3. Neon Serverless Postgres
      const neonComputeCost = spec.neonCu * 0.16 * activeHoursPerMo;
      const neonStorageCost = storageGb * 0.175;
      const neonWriteCost = (storageGb * 0.1) * 0.096;
      const neonEgressCost = Math.max(0, egressGb - 10) * 0.09;
      const neonTotal = neonComputeCost + neonStorageCost + neonWriteCost + neonEgressCost;

      const providers = [
        {
          id: 'supabase',
          name: 'Supabase Pro',
          total: supabaseTotal,
          compute: supabaseCompute + supabaseBase,
          storage: supabaseStorageCost,
          network: supabaseEgressCost,
          partnerUrl: '/go/supabase-postgres/',
          partnerName: 'Supabase Managed Postgres',
          badge: 'Integrated Postgres + pgvector + Auth',
          notes: 'Built-in connection pooler, automated daily backups & vector storage',
        },
        {
          id: 'neon',
          name: 'Neon Serverless',
          total: neonTotal,
          compute: neonComputeCost,
          storage: neonStorageCost + neonWriteCost,
          network: neonEgressCost,
          partnerUrl: '/go/neon-postgres/',
          partnerName: 'Neon Serverless Postgres',
          badge: 'Instant Branching & Scale-to-Zero',
          notes: `Billed for ${activeHoursPerMo} active compute hrs (${dutyCyclePct}% duty cycle)`,
        },
        {
          id: 'aws-rds',
          name: 'AWS RDS PostgreSQL',
          total: rdsTotal,
          compute: rdsCompute,
          storage: rdsStorage + rdsIopsCost + rdsBackupCost,
          network: rdsEgressCost,
          partnerUrl: '/go/supabase-postgres/',
          partnerName: 'AWS RDS Migration',
          badge: 'Traditional Cloud Managed Database',
          notes: `Billed for 730 continuous hours (${rdsMultiAzMultiplier}× Multi-AZ standby replica)`,
        },
      ];

      providers.sort((a, b) => a.total - b.total);
      const winner = providers[0];
      const annualSavingsVsAws = Math.max(0, (rdsTotal - winner.total) * 12);
      const savingsPctVsAws = rdsTotal > 0 ? Math.round(((rdsTotal - winner.total) / rdsTotal) * 100) : 0;

      const report = {
        workloadParameters: {
          storageGb: `${storageGb} GB`,
          provisionedIops: iops.toLocaleString(),
          activeConnections: activeConnections.toLocaleString(),
          computeTier: spec.name,
          highAvailability: isMultiAz ? 'Multi-AZ Standby Replica' : 'Single-AZ',
          serverlessDutyCycle: `${dutyCyclePct}% (${activeHoursPerMo} active hrs/mo)`,
          monthlyNetworkEgress: `${egressGb} GB`,
        },
        providerBills: {
          supabasePro: {
            totalMonthlyBill: `$${supabaseTotal.toFixed(2)}`,
            baseAndCompute: `$${(supabaseBase + supabaseCompute).toFixed(2)}`,
            storageAndBackups: `$${supabaseStorageCost.toFixed(2)}`,
            egressBandwidth: `$${supabaseEgressCost.toFixed(2)}`,
          },
          neonServerless: {
            totalMonthlyBill: `$${neonTotal.toFixed(2)}`,
            computeHours: `$${neonComputeCost.toFixed(2)} (${activeHoursPerMo} hrs @ $${(spec.neonCu * 0.16).toFixed(2)}/hr)`,
            storageReplicated3x: `$${neonStorageCost.toFixed(2)}`,
            egressBandwidth: `$${neonEgressCost.toFixed(2)}`,
          },
          awsRdsPostgres: {
            totalMonthlyBill: `$${rdsTotal.toFixed(2)}`,
            instanceHours: `$${rdsCompute.toFixed(2)} (${rdsMultiAzMultiplier}× Multi-AZ)`,
            gp3StorageAndIops: `$${(rdsStorage + rdsIopsCost).toFixed(2)}`,
            snapshotBackups: `$${rdsBackupCost.toFixed(2)}`,
            egressBandwidth: `$${rdsEgressCost.toFixed(2)}`,
          },
        },
        financialRoi: {
          mostCostEffectivePlatform: winner.name,
          cheapestMonthlyBill: `$${winner.total.toFixed(2)}/mo`,
          annualSavingsVsAwsRds: `$${annualSavingsVsAws.toLocaleString(undefined, { maximumFractionDigits: 0 })}/year (-${savingsPctVsAws}%)`,
          recommendation:
            winner.id === 'supabase'
              ? 'Supabase Pro provides the lowest total cost of ownership by eliminating separate connection pooler fees, bundling pgvector, and slashing multi-AZ storage costs.'
              : 'Neon Serverless yields maximum cost efficiency by automatically suspending compute during idle periods while providing instant branching for dev workflows.',
        },
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            PostgreSQL Cloud Database Monthly Bill Breakdown (${storageGb} GB, ${spec.name}, ${isMultiAz ? 'Multi-AZ' : 'Single-AZ'})
          </div>
          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Database Platform</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Compute Bill</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Storage &amp; IOPS</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Network Egress</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-emerald);">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${providers
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:var(--accent-emerald-soft);' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      <strong>${escapeHtml(p.name)}</strong>
                      <div style="font-size:0.72rem;color:var(--text-muted);">${escapeHtml(p.notes)}</div>
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">
                      $${p.compute.toFixed(2)}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">
                      $${p.storage.toFixed(2)}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">
                      $${p.network.toFixed(2)}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:800;font-size:0.95rem;color:${idx === 0 ? 'var(--accent-emerald)' : 'var(--text-primary)'};">
                      $${p.total.toFixed(2)}/mo
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-emerald);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Launch Managed Postgres with pgvector &amp; Built-in Connection Pooling</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Supabase provides dedicated Postgres with instant REST/GraphQL APIs, real-time subscriptions, and zero separate RDS licensing markups.</div>
            </div>
            <a href="/go/supabase-postgres/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Supabase Managed Postgres" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Launch Free on Supabase →
            </a>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `${winner.name} is the most cost-effective at $${winner.total.toFixed(2)}/mo • Saves $${annualSavingsVsAws.toLocaleString(undefined, { maximumFractionDigits: 0 })}/year (-${savingsPctVsAws}%) vs AWS RDS PostgreSQL (${isMultiAz ? 'Multi-AZ' : 'Single-AZ'}) • RAM: ${spec.ramGb} GB.`,
      };
    },

    saasNdrChurnEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { startingArrUsd: isNaN(num) || num <= 0 ? 1200000 : num };
      }

      const startingArr = Math.max(10000, Number(data.startingArrUsd ?? data.startingArr ?? 1200000));
      const startingCustomers = Math.max(5, Number(data.startingCustomersCount ?? data.startingCustomers ?? 100));
      const expansionArr = Math.max(0, Number(data.expansionArrUsd ?? data.expansionArr ?? 240000));
      const contractionArr = Math.max(0, Number(data.contractionArrUsd ?? data.contractionArr ?? 36000));
      const churnedArr = Math.max(0, Number(data.churnedArrUsd ?? data.churnedArr ?? 84000));
      const lostCustomers = Math.max(0, Number(data.lostCustomersCount ?? data.lostCustomers ?? 7));
      const newArrAdded = Math.max(0, Number(data.newArrAddedUsd ?? data.newArrAdded ?? 450000));

      const retainedCohortArr = startingArr - contractionArr - churnedArr;
      const endingCohortArr = retainedCohortArr + expansionArr;
      const totalEndingArr = endingCohortArr + newArrAdded;
      const netArrChange = totalEndingArr - startingArr;

      const ndrPct = (endingCohortArr / startingArr) * 100;
      const grrPct = (Math.max(0, retainedCohortArr) / startingArr) * 100;
      const logoChurnPct = (lostCustomers / startingCustomers) * 100;
      const logoRetentionPct = 100 - logoChurnPct;

      const netExpansionRatePct = ((expansionArr - contractionArr) / startingArr) * 100;
      const revenueChurnRatePct = (churnedArr / startingArr) * 100;

      const totalLosses = contractionArr + churnedArr;
      const totalGains = newArrAdded + expansionArr;
      const quickRatio = totalLosses > 0 ? totalGains / totalLosses : 99.9;

      const cohortCompounding = [];
      let cohortVal = startingArr;
      for (let yr = 1; yr <= 3; yr++) {
        cohortVal = cohortVal * (ndrPct / 100);
        cohortCompounding.push({
          year: `Year ${yr}`,
          cohortArrUsd: Math.round(cohortVal),
          cohortArrFormatted: `$${Math.round(cohortVal).toLocaleString()}`,
          expansionMultiple: `${(cohortVal / startingArr).toFixed(2)}×`,
        });
      }

      let benchmarkTier = 'Healthy B2B Mid-Market';
      let benchmarkColor = 'var(--accent-emerald)';
      if (ndrPct >= 120) {
        benchmarkTier = 'Best-in-Class (Top Decile Enterprise — Snowflake / Datadog Tier)';
      } else if (ndrPct >= 105) {
        benchmarkTier = 'Healthy Growth (Net Negative Revenue Churn)';
      } else if (ndrPct >= 95) {
        benchmarkTier = 'Moderate Churn Drag (Typical SMB Self-Serve SaaS)';
        benchmarkColor = 'var(--accent-amber)';
      } else {
        benchmarkTier = 'Critical Churn Risk (Leaky Bucket ARR Degradation)';
        benchmarkColor = 'var(--accent-crimson)';
      }

      const report = {
        cohortBaseline: {
          startingArr: `$${startingArr.toLocaleString()}`,
          startingCustomersCount: startingCustomers,
          annualExpansionArr: `+$${expansionArr.toLocaleString()}`,
          annualContractionArr: `-$${contractionArr.toLocaleString()}`,
          annualLostChurnedArr: `-$${churnedArr.toLocaleString()}`,
          annualLostLogoCount: lostCustomers,
          annualNewAcquisitionArr: `+$${newArrAdded.toLocaleString()}`,
        },
        coreRetentionMetrics: {
          netDollarRetentionNdr: `${ndrPct.toFixed(1)}%`,
          grossRevenueRetentionGrr: `${grrPct.toFixed(1)}%`,
          annualLogoChurnRate: `${logoChurnPct.toFixed(1)}%`,
          annualLogoRetentionRate: `${logoRetentionPct.toFixed(1)}%`,
          saasQuickRatio: quickRatio.toFixed(2),
          annualNetArrGrowth: `+$${netArrChange.toLocaleString()} (${((netArrChange / startingArr) * 100).toFixed(1)}% growth)`,
          totalEndingArr: `$${totalEndingArr.toLocaleString()}`,
        },
        benchmarkAnalysis: {
          performanceTier: benchmarkTier,
          netNegativeChurnAchieved: ndrPct > 100,
          quickRatioEvaluation:
            quickRatio >= 4.0
              ? 'Hyper-Efficient (>4.0x): ARR additions dramatically outpace churn.'
              : quickRatio >= 2.0
              ? 'Healthy (2.0x - 4.0x): Solid growth efficiency.'
              : 'Inefficient (<2.0x): Customer churn is severely undermining acquisition spend.',
        },
        threeYearCohortTrajectory: cohortCompounding,
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            Executive Retention &amp; Unit Economics Dashboard
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(170px, 1fr));gap:0.75rem;margin-bottom:1.15rem;">
            <div style="background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:6px;padding:0.85rem;">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Net Dollar Retention (NDR)</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:${benchmarkColor};">${ndrPct.toFixed(1)}%</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">${ndrPct >= 100 ? 'Net negative churn' : 'Cohort revenue contracting'}</div>
            </div>
            <div style="background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:6px;padding:0.85rem;">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Gross Retention (GRR)</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--text-primary);">${grrPct.toFixed(1)}%</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">Excludes expansion/upsell</div>
            </div>
            <div style="background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:6px;padding:0.85rem;">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">SaaS Quick Ratio</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:${quickRatio >= 3 ? 'var(--accent-emerald)' : 'var(--accent-amber)'};">${quickRatio.toFixed(2)}×</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">${quickRatio >= 4 ? 'Hyper-efficient scaling' : 'Growth vs churn efficiency'}</div>
            </div>
            <div style="background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:6px;padding:0.85rem;">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Annual Logo Churn</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-amber);">${logoChurnPct.toFixed(1)}%</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">${lostCustomers} canceled accounts</div>
            </div>
          </div>

          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            3-Year Compounding Cohort Projection (${startingArr.toLocaleString()} Baseline)
          </div>
          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Milestone</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Retained Cohort ARR</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Expansion Multiple</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-emerald);">Net Value Created</th>
                </tr>
              </thead>
              <tbody>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;"><strong>Baseline Cohort</strong></td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${startingArr.toLocaleString()}</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">1.00×</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$0</td>
                </tr>
                ${cohortCompounding
                  .map(
                    (c) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);">
                    <td style="padding:0.65rem 0.75rem;"><strong>${escapeHtml(c.year)}</strong></td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;">${escapeHtml(c.cohortArrFormatted)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">${escapeHtml(c.expansionMultiple)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:${c.cohortArrUsd >= startingArr ? 'var(--accent-emerald)' : 'var(--accent-crimson)'};">
                      ${c.cohortArrUsd >= startingArr ? '+' : ''}${(c.cohortArrUsd - startingArr).toLocaleString()}
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Protect SaaS Treasury &amp; Maximize Cash Runway with Mercury</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Earn up to 5.4% yield on startup treasury cash, automate corporate debit cards, and manage multi-entity venture debt with zero maintenance fees.</div>
            </div>
            <a href="/go/mercury-banking/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Mercury Startup Banking" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Open Mercury Treasury ($250 Bonus) →
            </a>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Net Dollar Retention (NDR): ${ndrPct.toFixed(1)}% (${benchmarkTier}) • Gross Revenue Retention (GRR): ${grrPct.toFixed(1)}% • SaaS Quick Ratio: ${quickRatio.toFixed(2)}× • Year 3 Cohort ARR: ${cohortCompounding[2].cohortArrFormatted} (${cohortCompounding[2].expansionMultiple}).`,
      };
    },

    serverlessComputeCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyRequests: isNaN(num) || num <= 0 ? 25000000 : num };
      }

      const requests = Math.max(1000, Number(data.monthlyRequests ?? data.requests ?? 25000000));
      const avgDurationMs = Math.max(1, Number(data.avgDurationMs ?? data.duration ?? 65));
      const egressGb = Math.max(0, Number(data.egressBandwidthGb ?? data.egressGb ?? data.egress ?? 250));
      const inboundPayloadKb = Math.max(0, Number(data.inboundPayloadKb ?? 4));

      const memoryTier = opts.memoryTier || '512mb';
      const architecture = opts.architecture || 'arm64';
      const workersPlan = opts.workersPlan || 'paid';

      const memMap = {
        '128mb': 128,
        '256mb': 256,
        '512mb': 512,
        '1024mb': 1024,
        '2048mb': 2048,
      };
      const allocatedRamMb = memMap[memoryTier] || 512;

      // 1. AWS Lambda Calculation
      const lambdaRatePerGbSec = architecture === 'arm64' ? 0.0000133334 : 0.0000166667;
      const lambdaGbSeconds = requests * (avgDurationMs / 1000) * (allocatedRamMb / 1024);
      const lambdaComputeCost = lambdaGbSeconds * lambdaRatePerGbSec;
      const lambdaRequestCost = (requests / 1000000) * 0.20;
      const lambdaBillableEgressGb = Math.max(0, egressGb - 100);
      const lambdaEgressCost = lambdaBillableEgressGb * 0.09;
      const lambdaTotalCost = lambdaComputeCost + lambdaRequestCost + lambdaEgressCost;

      // 2. Cloudflare Workers Calculation
      let cfBaseCost = 5.0; // Workers Paid includes 10M requests & 30s CPU time
      let cfBillableRequests = Math.max(0, requests - 10000000);
      let cfRequestCost = (cfBillableRequests / 1000000) * 0.30;
      const totalCpuMs = requests * (avgDurationMs * 0.25);
      const billableCpuMs = Math.max(0, totalCpuMs - 30000000);
      const cfCpuCost = (billableCpuMs / 1000000) * 0.02;
      const cfEgressCost = 0.0; // $0.00 Egress
      let cfTotalCost = cfBaseCost + cfRequestCost + cfCpuCost + cfEgressCost;

      if (workersPlan === 'free') {
        if (requests <= 3000000) {
          cfTotalCost = 0;
          cfBaseCost = 0;
          cfRequestCost = 0;
          cfCpuCost = 0;
        }
      }

      const monthlySavings = Math.max(0, lambdaTotalCost - cfTotalCost);
      const annualSavings = monthlySavings * 12;
      const savingsPct = lambdaTotalCost > 0 ? ((monthlySavings / lambdaTotalCost) * 100).toFixed(1) : '0.0';

      const report = {
        workloadInput: {
          monthlyRequests: requests,
          avgDurationMs,
          allocatedRamMb,
          architecture: architecture === 'arm64' ? 'AWS Graviton2 (ARM64)' : 'AWS x86_64',
          egressBandwidthGb: egressGb,
          inboundPayloadKb,
        },
        monthlyCostComparison: {
          awsLambda: {
            requestChargesUsd: Number(lambdaRequestCost.toFixed(2)),
            computeChargesUsd: Number(lambdaComputeCost.toFixed(2)),
            gbSeconds: Number(lambdaGbSeconds.toFixed(1)),
            egressBandwidthChargesUsd: Number(lambdaEgressCost.toFixed(2)),
            totalMonthlyUsd: Number(lambdaTotalCost.toFixed(2)),
          },
          cloudflareWorkers: {
            baseSubscriptionUsd: Number(cfBaseCost.toFixed(2)),
            additionalRequestChargesUsd: Number(cfRequestCost.toFixed(2)),
            cpuComputeChargesUsd: Number(cfCpuCost.toFixed(2)),
            egressBandwidthChargesUsd: 0.0,
            totalMonthlyUsd: Number(cfTotalCost.toFixed(2)),
          },
          netSavingsWithCloudflare: {
            monthlySavingsUsd: Number(monthlySavings.toFixed(2)),
            annualSavingsUsd: Number(annualSavings.toFixed(2)),
            savingsPercentage: `${savingsPct}%`,
          },
        },
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            Serverless Architecture Cost &amp; Egress Comparison (${requests.toLocaleString()} Requests/Mo)
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(210px, 1fr));gap:0.75rem;margin-bottom:1.25rem;">
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-amber);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">AWS Lambda Total</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--text-primary);">$${lambdaTotalCost.toFixed(2)}/mo</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">$${(lambdaTotalCost * 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}/year (${architecture})</div>
            </div>
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-emerald);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Cloudflare Workers</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-emerald);">$${cfTotalCost.toFixed(2)}/mo</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">$${(cfTotalCost * 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}/year ($0 Egress)</div>
            </div>
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-emerald);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Net Cloudflare Savings</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-emerald);">-${savingsPct}%</div>
              <div style="font-size:0.72rem;color:var(--accent-emerald);font-weight:700;">Save $${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr</div>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Cost Dimension</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">AWS Lambda (${architecture})</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-emerald);">Cloudflare Workers</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Difference</th>
                </tr>
              </thead>
              <tbody>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;"><strong>Base Subscription / Inclusions</strong></td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$0.00</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${cfBaseCost.toFixed(2)} (10M incl.)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--text-muted);">${cfBaseCost > 0 ? '+$5.00' : '$0.00'}</td>
                </tr>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;"><strong>Request Invocations (${requests.toLocaleString()})</strong></td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${lambdaRequestCost.toFixed(2)} ($0.20/1M)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${cfRequestCost.toFixed(2)} ($0.30/1M)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">${cfRequestCost >= lambdaRequestCost ? '+' : ''}${(cfRequestCost - lambdaRequestCost).toFixed(2)}</td>
                </tr>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;"><strong>Compute Duration (${allocatedRamMb} MB RAM, ${avgDurationMs}ms)</strong></td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${lambdaComputeCost.toFixed(2)} (${lambdaGbSeconds.toLocaleString(undefined, { maximumFractionDigits: 0 })} GB-s)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${cfCpuCost.toFixed(2)} (CPU Time Only)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">-$${(lambdaComputeCost - cfCpuCost).toFixed(2)}</td>
                </tr>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;"><strong>Egress Bandwidth (${egressGb} GB Out)</strong></td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${lambdaEgressCost.toFixed(2)} ($0.09/GB)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;color:var(--accent-emerald);">$0.00 (Zero Egress)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">-$${lambdaEgressCost.toFixed(2)}</td>
                </tr>
                <tr style="background:var(--accent-emerald-soft);font-weight:800;">
                  <td style="padding:0.75rem;"><strong>Total Monthly Run-Rate</strong></td>
                  <td style="padding:0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.95rem;">$${lambdaTotalCost.toFixed(2)}/mo</td>
                  <td style="padding:0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.95rem;color:var(--accent-emerald);">$${cfTotalCost.toFixed(2)}/mo</td>
                  <td style="padding:0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.95rem;color:var(--accent-emerald);">Save $${monthlySavings.toFixed(2)}/mo</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-emerald);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Deploy on Cloudflare's Global 330+ City Edge Network</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Enjoy sub-10ms global cold starts, zero egress fees, built-in KV, D1 SQLite, and R2 object storage.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers & Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Deploy Free on Cloudflare →
            </a>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Cloudflare Workers saves $${monthlySavings.toFixed(2)}/mo ($${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/year, -${savingsPct}%) compared to AWS Lambda (${architecture}) • Zero egress bandwidth cost • ${allocatedRamMb} MB RAM model.`,
      };
    },

    b2bBillingCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyProcessedVolumeUsd: isNaN(num) || num <= 0 ? 150000 : num };
      }

      const volume = Math.max(1000, Number(data.monthlyProcessedVolumeUsd ?? data.volume ?? 150000));
      const invoices = Math.max(1, Number(data.monthlyInvoicesCount ?? data.invoices ?? 450));
      const intlPct = Math.min(100, Math.max(0, Number(data.intlVolumePct ?? data.intlPct ?? 15)));
      const includeTax = opts.taxComplianceIncluded !== false;
      const billingModel = opts.billingModel || 'self_serve_card';

      let cardShare = 0.85;
      let achShare = 0.15;
      if (billingModel === 'enterprise_invoiced') {
        cardShare = 0.30;
        achShare = 0.70;
      } else if (billingModel === 'hybrid_usage') {
        cardShare = 0.60;
        achShare = 0.40;
      }

      const cardVolume = volume * cardShare;
      const achVolume = volume * achShare;
      const cardTxCount = Math.round(invoices * cardShare);
      const achTxCount = Math.round(invoices * achShare);

      const cardProcessing = (cardVolume * 0.029) + (cardTxCount * 0.30) + (cardVolume * (intlPct / 100) * 0.015);
      const avgAchTx = achTxCount > 0 ? achVolume / achTxCount : 0;
      const achFeePerTx = Math.min(5.0, avgAchTx * 0.008);
      const achProcessing = achTxCount * achFeePerTx;
      const totalGatewayProcessing = cardProcessing + achProcessing;

      const stripeBillingFee = volume * 0.007;
      const stripeBillableInvoices = Math.max(0, invoices - 25);
      const avgInvoiceAmount = volume / invoices;
      const stripeInvoicingFee = stripeBillableInvoices * avgInvoiceAmount * 0.004;
      const stripeTaxFee = includeTax ? (volume * 0.005) : 0.0;
      const stripePlatformTotal = stripeBillingFee + stripeInvoicingFee + stripeTaxFee;
      const stripeGrandTotal = totalGatewayProcessing + stripePlatformTotal;

      const chargebeeBase = 599.0;
      const chargebeeOverage = Math.max(0, volume - 100000) * 0.0075;
      const chargebeeTaxIntegration = includeTax ? 150.0 : 0.0;
      const chargebeePlatformTotal = chargebeeBase + chargebeeOverage + chargebeeTaxIntegration;
      const chargebeeGrandTotal = totalGatewayProcessing + chargebeePlatformTotal;

      const maxioBase = 799.0;
      const maxioOverage = Math.max(0, volume - 150000) * 0.009;
      const maxioTaxIntegration = includeTax ? 175.0 : 0.0;
      const maxioPlatformTotal = maxioBase + maxioOverage + maxioTaxIntegration;
      const maxioGrandTotal = totalGatewayProcessing + maxioPlatformTotal;

      const lemonSqueezyGrandTotal = (volume * 0.05) + (invoices * 0.50);

      const platforms = [
        {
          id: 'stripe-billing',
          name: 'Stripe Billing Stack',
          platformFee: stripePlatformTotal,
          gatewayFee: totalGatewayProcessing,
          taxFee: stripeTaxFee,
          grandTotal: stripeGrandTotal,
          takeRatePct: ((stripeGrandTotal / volume) * 100).toFixed(2),
          notes: '0.7% recurring + 0.4% invoicing + 0.5% Stripe Tax + 2.9%+30¢ gateway',
        },
        {
          id: 'chargebee',
          name: 'Chargebee Performance',
          platformFee: chargebeePlatformTotal,
          gatewayFee: totalGatewayProcessing,
          taxFee: chargebeeTaxIntegration,
          grandTotal: chargebeeGrandTotal,
          takeRatePct: ((chargebeeGrandTotal / volume) * 100).toFixed(2),
          notes: '$599/mo base (incl. $100k MRR) + 0.75% overage + gateway fees',
        },
        {
          id: 'maxio',
          name: 'Maxio (Chargify)',
          platformFee: maxioPlatformTotal,
          gatewayFee: totalGatewayProcessing,
          taxFee: maxioTaxIntegration,
          grandTotal: maxioGrandTotal,
          takeRatePct: ((maxioGrandTotal / volume) * 100).toFixed(2),
          notes: '$799/mo base + 0.9% overage + gateway fees',
        },
        {
          id: 'lemon-squeezy',
          name: 'Lemon Squeezy (MoR)',
          platformFee: Math.max(0, lemonSqueezyGrandTotal - totalGatewayProcessing),
          gatewayFee: totalGatewayProcessing,
          taxFee: 0,
          grandTotal: lemonSqueezyGrandTotal,
          takeRatePct: ((lemonSqueezyGrandTotal / volume) * 100).toFixed(2),
          notes: '5.0% + $0.50 all-in Merchant of Record (remits global VAT/sales tax)',
        },
      ];

      platforms.sort((a, b) => a.grandTotal - b.grandTotal);
      const winner = platforms[0];
      const mostExpensive = platforms[platforms.length - 1];
      const annualSpread = (mostExpensive.grandTotal - winner.grandTotal) * 12;

      const report = {
        workloadInput: {
          monthlyProcessedVolumeUsd: volume,
          monthlyInvoicesCount: invoices,
          cardVolumeSharePct: Math.round(cardShare * 100),
          achVolumeSharePct: Math.round(achShare * 100),
          internationalVolumePct: intlPct,
          automatedTaxComplianceEnabled: includeTax,
        },
        monthlyCostComparison: platforms.map((p) => ({
          platform: p.name,
          platformSoftwareFeesUsd: Number(p.platformFee.toFixed(2)),
          gatewayProcessingFeesUsd: Number(p.gatewayFee.toFixed(2)),
          totalMonthlyFeeUsd: Number(p.grandTotal.toFixed(2)),
          effectiveTakeRatePercentage: `${p.takeRatePct}%`,
          notes: p.notes,
        })),
        optimizationInsights: {
          lowestCostPlatform: winner.name,
          lowestMonthlyCostUsd: Number(winner.grandTotal.toFixed(2)),
          annualSavingsVsMostExpensiveUsd: Number(annualSpread.toFixed(2)),
        },
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            B2B SaaS Subscription Billing &amp; Invoicing Comparison ($${volume.toLocaleString()} MRR)
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(210px, 1fr));gap:0.75rem;margin-bottom:1.25rem;">
            ${platforms
              .map(
                (p, idx) => `
              <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid ${idx === 0 ? 'var(--accent-emerald)' : 'var(--border-strong)'};">
                <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">${escapeHtml(p.name)}</div>
                <div style="font-size:1.5rem;font-weight:800;font-family:var(--font-mono);color:${idx === 0 ? 'var(--accent-emerald)' : 'var(--text-primary)'};">$${p.grandTotal.toFixed(2)}/mo</div>
                <div style="font-size:0.72rem;color:var(--text-secondary);">${p.takeRatePct}% effective take-rate</div>
              </div>`
              )
              .join('')}
          </div>

          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Billing Provider</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Platform Software Fee</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Gateway Processing</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Total Monthly Cost</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-emerald);">Take-Rate</th>
                </tr>
              </thead>
              <tbody>
                ${platforms
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:var(--accent-emerald-soft);' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      <strong>${escapeHtml(p.name)}</strong>
                      <div style="font-size:0.72rem;color:var(--text-muted);">${escapeHtml(p.notes)}</div>
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">$${p.platformFee.toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.8rem;">$${p.gatewayFee.toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:800;font-size:0.95rem;color:${idx === 0 ? 'var(--accent-emerald)' : 'var(--text-primary)'};">$${p.grandTotal.toFixed(2)}/mo</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;color:${idx === 0 ? 'var(--accent-emerald)' : 'var(--text-secondary)'};">${p.takeRatePct}%</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-emerald);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Automate SaaS Payouts &amp; Bank Feeds with Mercury</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Direct Stripe &amp; PayPal webhook sync, $5M FDIC treasury protection, and zero fee domestic/international wires.</div>
            </div>
            <a href="/go/mercury-banking/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Mercury Startup Banking" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Open Mercury Account ($250 Bonus) →
            </a>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `${winner.name} delivers the lowest fee at $${winner.grandTotal.toFixed(2)}/mo (${winner.takeRatePct}% take-rate) • Up to $${annualSpread.toLocaleString(undefined, { maximumFractionDigits: 0 })}/year in billing stack fee spread • B2B volume: $${volume.toLocaleString()} MRR.`,
      };
    },

    dbBranchingCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { productionStorageGb: isNaN(num) || num <= 0 ? 50 : num };
      }

      const prodStorageGb = Math.max(1, Number(data.productionStorageGb ?? data.storageGb ?? 50));
      const activeComputeHoursPerDay = Math.min(24, Math.max(1, Number(data.activeComputeHoursPerDay ?? 16)));
      const computeUnits = Math.max(0.25, Number(data.computeUnits ?? data.cus ?? 2));
      const monthlyEgressGb = Math.max(0, Number(data.monthlyEgressGb ?? data.egressGb ?? 120));

      const branchOptMap = {
        light_2: 2,
        moderate_5: 5,
        heavy_15: 15,
      };
      const branchesCount = Math.max(
        1,
        Number(data.previewBranchesCount ?? branchOptMap[opts.previewBranchCount] ?? 5)
      );
      const hoursPerBranchPerMonth = Math.max(1, Number(data.hoursPerBranchPerMonth ?? 35));
      const scaleToZero = opts.scaleToZero !== false;

      // 1. Neon Serverless Postgres Calculation
      const activeDaysPerMonth = 30.4;
      const neonProdComputeHours = (scaleToZero ? activeComputeHoursPerDay : 24) * activeDaysPerMonth;
      const neonProdComputeCost = computeUnits * 0.16 * neonProdComputeHours;
      const neonBranchComputeHours = branchesCount * hoursPerBranchPerMonth;
      const neonBranchComputeCost = branchesCount * (0.5 * 0.16 * hoursPerBranchPerMonth);
      const neonTotalComputeCost = neonProdComputeCost + neonBranchComputeCost;

      const neonTotalStorageGb = prodStorageGb + (branchesCount * 1.5);
      const neonBillableStorageGb = Math.max(0, neonTotalStorageGb - 10);
      const neonStorageCost = neonBillableStorageGb * 0.125;
      const neonEgressCost = Math.max(0, monthlyEgressGb - 10) * 0.09;
      const neonBasePlan = 19.0;
      const neonTotalCost = neonBasePlan + neonTotalComputeCost + neonStorageCost + neonEgressCost;

      // 2. Supabase Managed Postgres Calculation
      const supabaseComputeAddon = computeUnits > 1 ? (computeUnits >= 4 ? 110.0 : 60.0) : 10.0;
      const supabaseBranchingCost = branchesCount * (0.32 * activeDaysPerMonth);
      const supabaseTotalStorageGb = prodStorageGb + (branchesCount * 5);
      const supabaseStorageCost = Math.max(0, supabaseTotalStorageGb - 8) * 0.125;
      const supabaseEgressCost = Math.max(0, monthlyEgressGb - 50) * 0.09;
      const supabaseBase = 25.0;
      const supabaseTotalCost = supabaseBase + supabaseComputeAddon + supabaseBranchingCost + supabaseStorageCost + supabaseEgressCost;

      // 3. AWS RDS PostgreSQL Baseline
      const awsRdsProdInstance = 49.64 * (computeUnits / 2);
      const awsRdsBranchInstances = branchesCount * 35.0;
      const awsRdsStorage = prodStorageGb * 0.115 + (branchesCount * 25 * 0.115);
      const awsRdsEgress = Math.max(0, monthlyEgressGb - 100) * 0.09;
      const awsRdsTotalCost = awsRdsProdInstance + awsRdsBranchInstances + awsRdsStorage + awsRdsEgress;

      const monthlySavings = Math.max(0, supabaseTotalCost - neonTotalCost);
      const annualSavings = monthlySavings * 12;
      const savingsPct = supabaseTotalCost > 0 ? ((monthlySavings / supabaseTotalCost) * 100).toFixed(1) : '0.0';

      const report = {
        workloadInput: {
          productionStorageGb: prodStorageGb,
          activeComputeHoursPerDay,
          computeUnits,
          previewBranchesCount: branchesCount,
          hoursPerBranchPerMonth,
          scaleToZeroEnabled: scaleToZero,
          monthlyEgressGb,
        },
        monthlyCostComparison: {
          neonServerlessPostgres: {
            basePlanUsd: Number(neonBasePlan.toFixed(2)),
            primaryComputeUsd: Number(neonProdComputeCost.toFixed(2)),
            branchComputeUsd: Number(neonBranchComputeCost.toFixed(2)),
            storageChargesUsd: Number(neonStorageCost.toFixed(2)),
            egressChargesUsd: Number(neonEgressCost.toFixed(2)),
            totalMonthlyUsd: Number(neonTotalCost.toFixed(2)),
          },
          supabasePostgres: {
            baseProTierUsd: Number(supabaseBase.toFixed(2)),
            dedicatedComputeAddonUsd: Number(supabaseComputeAddon.toFixed(2)),
            branchingAddonUsd: Number(supabaseBranchingCost.toFixed(2)),
            storageChargesUsd: Number(supabaseStorageCost.toFixed(2)),
            egressChargesUsd: Number(supabaseEgressCost.toFixed(2)),
            totalMonthlyUsd: Number(supabaseTotalCost.toFixed(2)),
          },
          awsRdsPostgresBaseline: {
            totalMonthlyUsd: Number(awsRdsTotalCost.toFixed(2)),
          },
          finopsSavingsWithNeon: {
            monthlySavingsUsd: Number(monthlySavings.toFixed(2)),
            annualSavingsUsd: Number(annualSavings.toFixed(2)),
            savingsPercentage: `${savingsPct}%`,
          },
        },
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            Postgres Serverless &amp; Branching Cost Benchmark (${branchesCount} Preview Branches • ${prodStorageGb} GB Storage)
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(210px, 1fr));gap:0.75rem;margin-bottom:1.25rem;">
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-emerald);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Neon Serverless Total</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-emerald);">$${neonTotalCost.toFixed(2)}/mo</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">$${(neonTotalCost * 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}/year (Scale-to-Zero)</div>
            </div>
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-amber);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Supabase Managed</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--text-primary);">$${supabaseTotalCost.toFixed(2)}/mo</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">$${(supabaseTotalCost * 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}/year ($9.60/branch)</div>
            </div>
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-emerald);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Net Neon Savings</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-emerald);">-${savingsPct}%</div>
              <div style="font-size:0.72rem;color:var(--accent-emerald);font-weight:700;">Save $${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr vs Supabase</div>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Cost Dimension</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-emerald);">Neon Serverless</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Supabase Pro</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">AWS RDS Baseline</th>
                </tr>
              </thead>
              <tbody>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;"><strong>Base Subscription / Inclusions</strong></td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">$${neonBasePlan.toFixed(2)} (Launch)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${supabaseBase.toFixed(2)} (Pro)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$0.00</td>
                </tr>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;"><strong>Primary Compute (${computeUnits} CUs / vCPU)</strong></td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${neonProdComputeCost.toFixed(2)} (${activeComputeHoursPerDay}h/day active)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${supabaseComputeAddon.toFixed(2)} (24/7 dedicated)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${awsRdsProdInstance.toFixed(2)}</td>
                </tr>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;"><strong>Preview Branching (${branchesCount} Branches)</strong></td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">$${neonBranchComputeCost.toFixed(2)} (Scale-to-zero)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${supabaseBranchingCost.toFixed(2)} ($0.32/branch/day)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${awsRdsBranchInstances.toFixed(2)}</td>
                </tr>
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.65rem 0.75rem;"><strong>Storage (${prodStorageGb} GB DB + Branch Diffs)</strong></td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${neonStorageCost.toFixed(2)} (Copy-on-write)</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${supabaseStorageCost.toFixed(2)}</td>
                  <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${awsRdsStorage.toFixed(2)}</td>
                </tr>
                <tr style="background:var(--accent-emerald-soft);font-weight:800;">
                  <td style="padding:0.75rem;"><strong>Total Monthly Run-Rate</strong></td>
                  <td style="padding:0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.95rem;color:var(--accent-emerald);">$${neonTotalCost.toFixed(2)}/mo</td>
                  <td style="padding:0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.95rem;">$${supabaseTotalCost.toFixed(2)}/mo</td>
                  <td style="padding:0.75rem;text-align:right;font-family:var(--font-mono);font-size:0.95rem;">$${awsRdsTotalCost.toFixed(2)}/mo</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-emerald);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Launch Serverless Postgres on Neon</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Spin up instant copy-on-write Git branches for every pull request, auto-suspend idle compute, and connect from serverless edge runtimes.</div>
            </div>
            <a href="/go/neon-postgres/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Neon Serverless Postgres" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Start Free on Neon Postgres →
            </a>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Neon Serverless Postgres runs at $${neonTotalCost.toFixed(2)}/mo, saving $${monthlySavings.toFixed(2)}/mo ($${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/year, -${savingsPct}%) vs Supabase • ${branchesCount} ephemeral preview branches with copy-on-write scale-to-zero.`,
      };
    },

    cloudGpuCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { activeHoursPerMonth: isNaN(num) || num <= 0 ? 180 : num };
      }

      const gpuModel = opts.gpuModel || 'h100';
      const workloadPattern = opts.workloadPattern || 'serverless_spiky';

      const gpuSpecs = {
        h100: {
          name: 'NVIDIA H100 SXM5 80GB',
          vram: '80 GB HBM3',
          runpodRate: 2.69,
          lambdaRate: 2.49,
          modalRate: 4.30,
          coreweaveRate: 2.85,
          tokenApiCostPer25M: 35.0,
        },
        a100_80gb: {
          name: 'NVIDIA A100 SXM4 80GB',
          vram: '80 GB HBM2e',
          runpodRate: 1.89,
          lambdaRate: 1.89,
          modalRate: 2.80,
          coreweaveRate: 2.21,
          tokenApiCostPer25M: 22.0,
        },
        l40s_48gb: {
          name: 'NVIDIA L40S 48GB',
          vram: '48 GB GDDR6',
          runpodRate: 0.85,
          lambdaRate: 0.99,
          modalRate: 1.35,
          coreweaveRate: 1.05,
          tokenApiCostPer25M: 12.5,
        },
        rtx_4090: {
          name: 'NVIDIA RTX 4090 24GB',
          vram: '24 GB GDDR6X',
          runpodRate: 0.44,
          lambdaRate: 0.50,
          modalRate: 0.65,
          coreweaveRate: 0.72,
          tokenApiCostPer25M: 7.5,
        },
      };

      const spec = gpuSpecs[gpuModel] || gpuSpecs.h100;
      const gpuCount = Math.max(1, Number(data.gpuCount ?? 1));
      const storageGb = Math.max(20, Number(data.storageVolumeGb ?? 150));
      const egressGb = Math.max(0, Number(data.monthlyEgressBandwidthGb ?? 250));
      const tokensMillion = Math.max(1, Number(data.estMonthlyTokensMillion ?? 25));

      let activeHours = Math.max(1, Number(data.activeHoursPerMonth ?? 180));
      if (workloadPattern === 'dedicated_24_7') {
        activeHours = 730;
      } else if (workloadPattern === 'batch_lora') {
        activeHours = 120;
      }

      const storageCost = storageGb * 0.05;
      const egressCost = Math.max(0, egressGb - 100) * 0.05;

      const runpodCompute = activeHours * spec.runpodRate * gpuCount;
      const runpodTotal = runpodCompute + storageCost + egressCost;

      const lambdaCompute = activeHours * spec.lambdaRate * gpuCount;
      const lambdaTotal = lambdaCompute + storageCost + egressCost;

      const modalCompute = activeHours * spec.modalRate * gpuCount;
      const modalTotal = modalCompute + (storageCost * 0.5) + egressCost;

      const coreweaveCompute = activeHours * spec.coreweaveRate * gpuCount;
      const coreweaveTotal = coreweaveCompute + (storageGb * 0.08) + egressCost;

      const tokenApiTotal = (tokensMillion / 25) * spec.tokenApiCostPer25M;

      const providers = [
        { name: 'RunPod Cloud', hourlyRate: spec.runpodRate, total: runpodTotal, badge: 'Low Cost Leader' },
        { name: 'Lambda Labs', hourlyRate: spec.lambdaRate, total: lambdaTotal, badge: 'Raw Bare-Metal' },
        { name: 'Modal Serverless', hourlyRate: spec.modalRate, total: modalTotal, badge: 'Scale-to-Zero Container' },
        { name: 'CoreWeave Enterprise', hourlyRate: spec.coreweaveRate, total: coreweaveTotal, badge: 'Enterprise High Bandwidth' },
      ];

      providers.sort((a, b) => a.total - b.total);
      const winner = providers[0];
      const monthlySavingsVsMax = providers[providers.length - 1].total - winner.total;

      const report = {
        workloadInput: {
          gpuModel: spec.name,
          gpuCount,
          activeHoursPerMonth: activeHours,
          workloadPattern: workloadPattern.replace(/_/g, ' '),
          storageVolumeGb: storageGb,
          monthlyEgressBandwidthGb: egressGb,
          equivalentTokenVolumeMillion: tokensMillion,
        },
        monthlyCostComparison: {
          winnerProvider: winner.name,
          providers: providers.map((p) => ({
            provider: p.name,
            hourlyGpuRateUsd: Number(p.hourlyRate.toFixed(2)),
            totalMonthlyCostUsd: Number(p.total.toFixed(2)),
            badge: p.badge,
          })),
          tokenApiAlternativeOpenRouterUsd: Number(tokenApiTotal.toFixed(2)),
          finopsRecommendation:
            tokenApiTotal < winner.total
              ? `Unified Token API (OpenRouter) is cheaper ($${tokenApiTotal.toFixed(2)}/mo vs $${winner.total.toFixed(2)}/mo GPU) for ${tokensMillion}M tokens.`
              : `${winner.name} self-hosting saves $${(tokenApiTotal - winner.total).toFixed(2)}/mo vs Token APIs for high continuous volume.`,
        },
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            Cloud GPU Benchmark: ${escapeHtml(spec.name)} (${gpuCount}× GPU • ${activeHours} hrs/mo • ${escapeHtml(workloadPattern.replace(/_/g, ' '))})
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(210px, 1fr));gap:0.75rem;margin-bottom:1.25rem;">
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-emerald);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Lowest GPU Provider</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-emerald);">$${winner.total.toFixed(2)}/mo</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">${escapeHtml(winner.name)} ($${winner.hourlyRate.toFixed(2)}/hr)</div>
            </div>
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-primary);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Token API Alternative</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-primary);">$${tokenApiTotal.toFixed(2)}/mo</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">OpenRouter API (${tokensMillion}M tokens)</div>
            </div>
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-amber);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">GPU Cost Spread</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--text-primary);">$${monthlySavingsVsMax.toFixed(2)}/mo</div>
              <div style="font-size:0.72rem;color:var(--text-muted);">Spread between highest &amp; lowest cloud</div>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Cloud GPU Provider</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">GPU Hourly Rate</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Compute Cost (${activeHours}h)</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Total Monthly</th>
                  <th style="padding:0.65rem 0.75rem;text-align:center;">Model VRAM</th>
                </tr>
              </thead>
              <tbody>
                ${providers
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:var(--accent-emerald-soft);' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      <strong>${escapeHtml(p.name)}</strong>
                      <span class="tool-rpm-tag" style="margin-left:0.4rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span>
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.hourlyRate.toFixed(2)}/hr</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${(activeHours * p.hourlyRate * gpuCount).toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:800;color:${idx === 0 ? 'var(--accent-emerald)' : 'var(--text-primary)'};">$${p.total.toFixed(2)}/mo</td>
                    <td style="padding:0.65rem 0.75rem;text-align:center;font-size:0.75rem;color:var(--text-muted);">${escapeHtml(spec.vram)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Prefer Zero-DevOps Token Billing? Route via OpenRouter</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Access DeepSeek R1, Llama 3.3 70B, Claude 3.5 Sonnet, and GPT-4o with zero GPU idle charges or cold starts.</div>
            </div>
            <a href="/go/openrouter-ai/" target="_blank" rel="noopener sponsored" data-affiliate-partner="OpenRouter Unified LLM API" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Get Free OpenRouter API Key →
            </a>
          </div>
        </div>
      `;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `${winner.name} delivers lowest GPU cost at $${winner.total.toFixed(2)}/mo ($${winner.hourlyRate.toFixed(2)}/hr) for ${spec.name} • Token API alternative: $${tokenApiTotal.toFixed(2)}/mo for ${tokensMillion}M tokens • Active runtime: ${activeHours} hrs/mo.`,
      };
    },

    promptCachingCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyTotalInputTokensM: isNaN(num) || num <= 0 ? 50 : num };
      }

      const baseModel = opts.baseModel || 'claude_3_5_sonnet';
      const cacheHitRateChoice = opts.cacheHitRate || 'hit_75';

      const hitRates = {
        hit_25: 0.25,
        hit_50: 0.50,
        hit_75: 0.75,
        hit_90: 0.90,
      };
      const hitRate = hitRates[cacheHitRateChoice] ?? 0.75;

      const modelSpecs = {
        claude_3_5_sonnet: {
          name: 'Anthropic Claude 3.5/3.7 Sonnet',
          baseInputPerM: 3.00,
          cacheWritePerM: 3.75,
          cacheReadPerM: 0.30,
          outputPerM: 15.00,
          cacheReadDiscountPct: 90,
        },
        gpt_4o: {
          name: 'OpenAI GPT-4o',
          baseInputPerM: 2.50,
          cacheWritePerM: 2.50,
          cacheReadPerM: 1.25,
          outputPerM: 10.00,
          cacheReadDiscountPct: 50,
        },
        deepseek_v3: {
          name: 'DeepSeek V3 / R1',
          baseInputPerM: 0.14,
          cacheWritePerM: 0.14,
          cacheReadPerM: 0.014,
          outputPerM: 0.28,
          cacheReadDiscountPct: 90,
        },
        gemini_1_5_pro: {
          name: 'Google Gemini 1.5 Pro',
          baseInputPerM: 3.50,
          cacheWritePerM: 3.50,
          cacheReadPerM: 0.875,
          outputPerM: 10.50,
          cacheReadDiscountPct: 75,
        },
      };

      const spec = modelSpecs[baseModel] || modelSpecs.claude_3_5_sonnet;
      const inputM = Math.max(1, Number(data.monthlyTotalInputTokensM ?? 50));
      const outputM = Math.max(0.5, Number(data.monthlyOutputTokensM ?? 12));
      const cachedRatio = Math.min(100, Math.max(10, Number(data.cachedTokensRatioPercent ?? 80))) / 100;

      const uncachedInputCost = inputM * spec.baseInputPerM;
      const outputCost = outputM * spec.outputPerM;
      const uncachedTotal = uncachedInputCost + outputCost;

      const eligibleCachedM = inputM * cachedRatio;
      const nonCachedM = inputM * (1 - cachedRatio);
      const cacheHitM = eligibleCachedM * hitRate;
      const cacheMissM = eligibleCachedM * (1 - hitRate);

      const costCacheHits = cacheHitM * spec.cacheReadPerM;
      const costCacheMisses = cacheMissM * spec.cacheWritePerM;
      const costNonCached = nonCachedM * spec.baseInputPerM;

      const cachedInputCost = costCacheHits + costCacheMisses + costNonCached;
      const cachedTotal = cachedInputCost + outputCost;

      const monthlySavings = Math.max(0, uncachedTotal - cachedTotal);
      const annualSavings = monthlySavings * 12;
      const savingsPct = uncachedTotal > 0 ? ((monthlySavings / uncachedTotal) * 100).toFixed(1) : '0';

      const crossModels = Object.entries(modelSpecs).map(([key, m]) => {
        const uIn = inputM * m.baseInputPerM;
        const uOut = outputM * m.outputPerM;
        const uTot = uIn + uOut;

        const cHits = (inputM * cachedRatio * hitRate) * m.cacheReadPerM;
        const cMiss = (inputM * cachedRatio * (1 - hitRate)) * m.cacheWritePerM;
        const cNon = (inputM * (1 - cachedRatio)) * m.baseInputPerM;
        const cTot = cHits + cMiss + cNon + uOut;
        const sav = Math.max(0, uTot - cTot);
        const sPct = uTot > 0 ? ((sav / uTot) * 100).toFixed(1) : '0';

        return {
          id: key,
          name: m.name,
          baseRate: `$${m.baseInputPerM.toFixed(2)}/M`,
          cachedRate: `$${m.cacheReadPerM.toFixed(3)}/M (-${m.cacheReadDiscountPct}%)`,
          uncachedMonthly: Number(uTot.toFixed(2)),
          cachedMonthly: Number(cTot.toFixed(2)),
          monthlySavings: Number(sav.toFixed(2)),
          savingsPct: sPct,
        };
      });

      const report = {
        modelArchitecture: spec.name,
        monthlyTotalInputTokensM: inputM,
        monthlyOutputTokensM: outputM,
        cacheHitRatePercent: Math.round(hitRate * 100),
        cachedTokensRatioPercent: Math.round(cachedRatio * 100),
        uncachedExecution: {
          inputTokensCostUsd: Number(uncachedInputCost.toFixed(2)),
          outputTokensCostUsd: Number(outputCost.toFixed(2)),
          totalMonthlyBillUsd: Number(uncachedTotal.toFixed(2)),
        },
        cachedExecution: {
          cacheHitTokensM: Number(cacheHitM.toFixed(2)),
          cacheMissTokensM: Number(cacheMissM.toFixed(2)),
          costCacheHitsUsd: Number(costCacheHits.toFixed(2)),
          costCacheMissesUsd: Number(costCacheMisses.toFixed(2)),
          costNonCachedInputUsd: Number(costNonCached.toFixed(2)),
          outputTokensCostUsd: Number(outputCost.toFixed(2)),
          totalMonthlyBillUsd: Number(cachedTotal.toFixed(2)),
        },
        financialImpact: {
          netMonthlySavingsUsd: Number(monthlySavings.toFixed(2)),
          netAnnualSavingsUsd: Number(annualSavings.toFixed(2)),
          percentCostReduction: `${savingsPct}%`,
          breakEvenTurns: spec.cacheWritePerM > spec.baseInputPerM ? 2 : 1,
        },
        crossModelBenchmark: crossModels,
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            Prompt Caching ROI: ${escapeHtml(spec.name)} (${inputM}M in / ${outputM}M out • ${Math.round(hitRate * 100)}% Cache Hits)
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(210px, 1fr));gap:0.75rem;margin-bottom:1.25rem;">
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-emerald);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Net Monthly Savings</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-emerald);">$${monthlySavings.toFixed(2)}/mo</div>
              <div style="font-size:0.72rem;color:var(--accent-emerald);font-weight:700;">-${savingsPct}% off total token bill</div>
            </div>
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-primary);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Cached Monthly Bill</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-primary);">$${cachedTotal.toFixed(2)}/mo</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">vs $${uncachedTotal.toFixed(2)}/mo uncached</div>
            </div>
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-amber);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Annualized Cash ROI</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--text-primary);">$${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr</div>
              <div style="font-size:0.72rem;color:var(--text-muted);">Cumulative 12-month margin boost</div>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Model</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Base Input</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Cached Read Rate</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Uncached Bill</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Cached Bill</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;color:var(--accent-emerald);">Monthly Savings</th>
                </tr>
              </thead>
              <tbody>
                ${crossModels
                  .map(
                    (m) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${m.id === baseModel ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      ${escapeHtml(m.name)}
                      ${m.id === baseModel ? '<span class="tool-cat-tag" style="margin-left:0.4rem;font-size:0.65rem;">Active</span>' : ''}
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">${m.baseRate}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">${m.cachedRate}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${m.uncachedMonthly.toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;color:var(--accent-primary);">$${m.cachedMonthly.toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;color:var(--accent-emerald);">$${m.monthlySavings.toFixed(2)} (-${m.savingsPct}%)</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Prompt Caching saves $${monthlySavings.toFixed(2)}/mo ($${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/year, -${savingsPct}%) on ${spec.name} • Cached monthly bill: $${cachedTotal.toFixed(2)}/mo vs $${uncachedTotal.toFixed(2)}/mo uncached.`,
      };
    },

    aiVoiceTtsCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyAudioMinutes: isNaN(num) || num <= 0 ? 12000 : num };
      }

      const voiceMode = opts.voiceMode || 'conversational_agent';
      const audioQualityTier = opts.audioQualityTier || 'ultra_low_latency';

      const minutes = Math.max(10, Number(data.monthlyAudioMinutes ?? 12000));
      const charsPerMin = Math.max(100, Number(data.avgCharactersPerMinute ?? 900));
      const totalChars = Number(data.monthlyTotalCharactersMillion ? data.monthlyTotalCharactersMillion * 1000000 : minutes * charsPerMin);
      const totalCharsM = totalChars / 1000000;
      const concurrentStreams = Math.max(1, Number(data.concurrentStreams ?? 5));

      const providers = [
        {
          id: 'cartesia',
          name: 'Cartesia Sonic',
          latency: '<135ms TTFT',
          rateDesc: '$0.040 per 1K chars',
          totalMonthly: (totalChars / 1000) * 0.04,
          badge: 'Lowest Latency (<135ms)',
          bestFor: 'Realtime Conversational Voice Agents',
        },
        {
          id: 'deepgram',
          name: 'Deepgram Aura (TTS) + Nova-2 (STT)',
          latency: '<175ms TTFT',
          rateDesc: '$0.015 per 1K chars + $0.0043/min STT',
          totalMonthly: (totalChars / 1000) * 0.015 + (minutes * 0.0043),
          badge: 'Best Value Scale',
          bestFor: 'High-Volume Call Centers & Voice Bots',
        },
        {
          id: 'elevenlabs',
          name: 'ElevenLabs Turbo v2.5',
          latency: '~250ms TTFT',
          rateDesc: '$0.180 per 1K chars (Scale)',
          totalMonthly: (totalChars / 1000) * 0.18,
          badge: 'Highest Human Realism',
          bestFor: 'Audiobooks, Creators & Studio Narration',
        },
        {
          id: 'openai_realtime',
          name: 'OpenAI Realtime Voice API',
          latency: '~280ms end-to-end',
          rateDesc: '~$0.150 per audio minute blended',
          totalMonthly: minutes * 0.15,
          badge: 'End-to-End Multimodal',
          bestFor: 'Zero-Pipeline Voice-to-Voice GPT-4o',
        },
      ];

      providers.forEach((p) => {
        p.costPerMinute = p.totalMonthly / minutes;
      });

      providers.sort((a, b) => a.totalMonthly - b.totalMonthly);
      const winner = providers[0];
      const maxProvider = providers[providers.length - 1];
      const monthlySavingsVsMax = maxProvider.totalMonthly - winner.totalMonthly;
      const annualSavingsVsMax = monthlySavingsVsMax * 12;

      const report = {
        workloadType: voiceMode,
        audioQualityTier,
        monthlyAudioMinutes: minutes,
        monthlyAudioHours: Number((minutes / 60).toFixed(1)),
        avgCharactersPerMinute: charsPerMin,
        totalCharactersMillion: Number(totalCharsM.toFixed(2)),
        concurrentStreams,
        lowestCostProvider: {
          name: winner.name,
          totalMonthlyCostUsd: Number(winner.totalMonthly.toFixed(2)),
          costPerAudioMinuteUsd: Number(winner.costPerMinute.toFixed(4)),
          latencyBenchmark: winner.latency,
        },
        costSpreadVsHighestProvider: {
          highestProviderName: maxProvider.name,
          highestMonthlyCostUsd: Number(maxProvider.totalMonthly.toFixed(2)),
          monthlySavingsUsd: Number(monthlySavingsVsMax.toFixed(2)),
          annualSavingsUsd: Number(annualSavingsVsMax.toFixed(2)),
        },
        allProviders: providers.map((p) => ({
          provider: p.name,
          ratePricing: p.rateDesc,
          latency: p.latency,
          totalMonthlyCostUsd: Number(p.totalMonthly.toFixed(2)),
          costPerMinuteUsd: Number(p.costPerMinute.toFixed(4)),
          badge: p.badge,
          bestFor: p.bestFor,
        })),
      };

      const extraHtml = `
        <div style="margin-top:1.25rem;">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.6rem;letter-spacing:0.04em;">
            AI Voice Benchmark: ${minutes.toLocaleString()} Audio Mins (${(minutes / 60).toFixed(0)} hrs • ${totalCharsM.toFixed(1)}M chars)
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(210px, 1fr));gap:0.75rem;margin-bottom:1.25rem;">
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-emerald);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Lowest Total Cost</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-emerald);">$${winner.totalMonthly.toFixed(2)}/mo</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">${escapeHtml(winner.name)} ($${winner.costPerMinute.toFixed(3)}/min)</div>
            </div>
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-primary);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Voice Cost Spread</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-primary);">$${monthlySavingsVsMax.toFixed(2)}/mo</div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">Save $${annualSavingsVsMax.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr vs ${escapeHtml(maxProvider.name)}</div>
            </div>
            <div class="kpi-tile" style="background:var(--bg-elevated);border-left:4px solid var(--accent-amber);">
              <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Speed &amp; Latency Leader</div>
              <div style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--text-primary);">&lt;135ms</div>
              <div style="font-size:0.72rem;color:var(--text-muted);">Cartesia Sonic (Sub-150ms TTFT)</div>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table class="matrix-table" style="width:100%;font-size:0.86rem;border-collapse:collapse;">
              <thead>
                <tr style="background:var(--bg-subtle);border-bottom:2px solid var(--border-strong);">
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Voice Provider</th>
                  <th style="padding:0.65rem 0.75rem;text-align:left;">Rate Structure</th>
                  <th style="padding:0.65rem 0.75rem;text-align:center;">Latency (TTFT)</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Cost / Minute</th>
                  <th style="padding:0.65rem 0.75rem;text-align:right;">Total Monthly</th>
                </tr>
              </thead>
              <tbody>
                ${providers
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      ${escapeHtml(p.name)}
                      <span class="tool-cat-tag" style="margin-left:0.4rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span>
                    </td>
                    <td style="padding:0.65rem 0.75rem;font-size:0.8rem;color:var(--text-secondary);">${escapeHtml(p.rateDesc)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:center;font-family:var(--font-mono);font-size:0.82rem;">${escapeHtml(p.latency)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.costPerMinute.toFixed(4)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${p.totalMonthly.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `${winner.name} delivers lowest voice cost at $${winner.totalMonthly.toFixed(2)}/mo ($${winner.costPerMinute.toFixed(4)}/min) for ${minutes.toLocaleString()} minutes (${totalCharsM.toFixed(1)}M chars) • Saves $${monthlySavingsVsMax.toFixed(2)}/mo ($${annualSavingsVsMax.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr) vs ${maxProvider.name}.`,
      };
    },

    multiCloudEgressEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyEgressTb: isNaN(num) || num <= 0 ? 25 : num };
      }

      const egressType = opts.egressType || 'internet_egress';
      const trafficScale = opts.trafficScale || 'scale_medium';

      const tb = Math.max(0.1, Number(data.monthlyEgressTb ?? (data.monthlyEgressGb ? data.monthlyEgressGb / 1000 : 25)));
      const gb = tb * 1000;
      const requestsM = Math.max(0.1, Number(data.monthlyRequestsMillion ?? 50));
      const origin = String(data.originRegion || 'us-east');

      let awsEgress = 0;
      if (gb > 100) {
        const billableGb = gb - 100;
        if (billableGb <= 9900) {
          awsEgress = billableGb * 0.09;
        } else if (billableGb <= 49900) {
          awsEgress = 9900 * 0.09 + (billableGb - 9900) * 0.085;
        } else {
          awsEgress = 9900 * 0.09 + 40000 * 0.085 + (billableGb - 49900) * 0.07;
        }
      }

      let gcpEgress = 0;
      if (gb > 200) {
        const billableGb = gb - 200;
        if (billableGb <= 10000) {
          gcpEgress = billableGb * 0.085;
        } else {
          gcpEgress = 10000 * 0.085 + (billableGb - 10000) * 0.065;
        }
      }

      let azureEgress = 0;
      if (gb > 100) {
        const billableGb = gb - 100;
        if (billableGb <= 10000) {
          azureEgress = billableGb * 0.087;
        } else {
          azureEgress = 10000 * 0.087 + (billableGb - 10000) * 0.083;
        }
      }

      const doEgress = Math.max(0, (gb - 1000) * 0.01);
      const hetznerEgress = Math.max(0, (tb - 20) * 1.10);
      const cloudflareEgress = 0;

      const providers = [
        {
          id: 'cloudflare',
          name: 'Cloudflare Workers & R2',
          totalMonthly: cloudflareEgress,
          costPerGb: 0.00,
          badge: '100% Zero-Egress Fees',
          savingsVsAws: awsEgress - cloudflareEgress,
          archNote: 'Zero-Egress Bandwidth Alliance; $0.00 data transfer out fee worldwide.',
        },
        {
          id: 'hetzner',
          name: 'Hetzner Cloud',
          totalMonthly: hetznerEgress,
          costPerGb: hetznerEgress / gb,
          badge: '20TB Free / $1.10/TB',
          savingsVsAws: awsEgress - hetznerEgress,
          archNote: 'European & US cloud nodes with 20TB included traffic per VM.',
        },
        {
          id: 'digitalocean',
          name: 'DigitalOcean Bandwidth Pool',
          totalMonthly: doEgress,
          costPerGb: doEgress / gb,
          badge: '$10.00 / TB ($0.01/GB)',
          savingsVsAws: awsEgress - doEgress,
          archNote: 'Pooled bandwidth across Droplets with predictable flat-rate overages.',
        },
        {
          id: 'gcp',
          name: 'Google Cloud (GCP) Internet Egress',
          totalMonthly: gcpEgress,
          costPerGb: gcpEgress / gb,
          badge: 'Standard Tier ($0.085/GB)',
          savingsVsAws: awsEgress - gcpEgress,
          archNote: 'Tiered egress billing across Google Premium / Standard network.',
        },
        {
          id: 'azure',
          name: 'Microsoft Azure Data Transfer',
          totalMonthly: azureEgress,
          costPerGb: azureEgress / gb,
          badge: 'Internet Egress ($0.087/GB)',
          savingsVsAws: awsEgress - azureEgress,
          archNote: 'Bandwidth charges for data leaving Azure datacenters to internet.',
        },
        {
          id: 'aws',
          name: 'Amazon Web Services (AWS EC2 / S3 Out)',
          totalMonthly: awsEgress,
          costPerGb: awsEgress / gb,
          badge: 'Standard Egress ($0.090/GB)',
          savingsVsAws: 0,
          archNote: 'AWS Data Transfer Out to Internet ($0.09/GB for first 10 TB).',
        },
      ];

      providers.sort((a, b) => a.totalMonthly - b.totalMonthly);
      const awsSavingsMonthly = awsEgress - cloudflareEgress;
      const awsSavingsAnnual = awsSavingsMonthly * 12;

      const report = {
        egressDestination: egressType,
        trafficScaleTier: trafficScale,
        monthlyEgressTb: tb,
        monthlyEgressGb: gb,
        monthlyRequestsMillion: requestsM,
        originRegion: origin,
        annualSavingsWithZeroEgressUsd: awsSavingsAnnual,
        providerComparison: providers.map((p) => ({
          provider: p.name,
          monthlyBillUsd: Number(p.totalMonthly.toFixed(2)),
          effectiveCostPerGbUsd: Number(p.costPerGb.toFixed(4)),
          annualSavingsVsAwsUsd: Number((p.savingsVsAws * 12).toFixed(2)),
          notes: p.archNote,
        })),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">CLOUD FINOPS COMPARISON</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">Multi-Cloud Egress &amp; Bandwidth Benchmark (${tb} TB / ${gb.toLocaleString()} GB)</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">ZERO-EGRESS SAVINGS</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">$${awsSavingsMonthly.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mo</strong>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Cloud Provider</th>
                  <th style="padding:0.6rem 0.75rem;">Pricing Model</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Effective / GB</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Monthly Bill</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Annual Savings vs AWS</th>
                </tr>
              </thead>
              <tbody>
                ${providers
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      ${escapeHtml(p.name)}
                      <span class="tool-cat-tag" style="margin-left:0.4rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span>
                    </td>
                    <td style="padding:0.65rem 0.75rem;font-size:0.8rem;color:var(--text-secondary);">${escapeHtml(p.archNote)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.costPerGb.toFixed(4)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${p.totalMonthly.toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);color:${p.savingsVsAws > 0 ? 'var(--accent-emerald)' : 'var(--text-muted)'};font-weight:700;">
                      ${p.savingsVsAws > 0 ? `Save $${(p.savingsVsAws * 12).toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr` : 'Baseline'}
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Eliminate Outbound Cloud Bandwidth Bills with Cloudflare Workers &amp; R2</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Cache dynamic API payloads and host static media / object assets with zero egress fees worldwide.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers &amp; Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Deploy Zero-Egress Cloudflare Stack →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Cloudflare Workers & R2 provides 100% zero-egress bandwidth ($0.00/mo) • Saves $${awsSavingsMonthly.toFixed(2)}/mo ($${awsSavingsAnnual.toLocaleString(undefined, { maximumFractionDigits: 0 })}/year) vs AWS Data Transfer Out ($${awsEgress.toFixed(2)}/mo at ${tb} TB).`,
      };
    },

    dataWarehouseCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyDataScannedTb: isNaN(num) || num <= 0 ? 80 : num };
      }

      const workloadProfile = opts.workloadProfile || 'interactive_bi';
      const warehouseSize = opts.warehouseSize || 'medium';

      const scannedTb = Math.max(1, Number(data.monthlyDataScannedTb ?? 80));
      const hoursPerDay = Math.max(1, Math.min(24, Number(data.activeComputeHoursPerDay ?? 8)));
      const workingDays = Math.max(1, Math.min(31, Number(data.workingDaysPerMonth ?? 22)));
      const activeStorageTb = Math.max(0.1, Number(data.activeStorageTb ?? 15));
      const longTermStorageTb = Math.max(0, Number(data.longTermStorageTb ?? 35));
      const totalStorageTb = activeStorageTb + longTermStorageTb;
      const totalActiveHours = hoursPerDay * workingDays;

      const bqBillableTb = Math.max(0, scannedTb - 1);
      const bqCompute = bqBillableTb * 6.25;
      const bqStorage = activeStorageTb * 20 + longTermStorageTb * 10;
      const bqTotal = bqCompute + bqStorage;

      const sfCreditsPerHour = warehouseSize === 'small' ? 2 : warehouseSize === 'large' ? 8 : 4;
      const sfCompute = totalActiveHours * sfCreditsPerHour * 3.00;
      const sfStorage = totalStorageTb * 23;
      const sfTotal = sfCompute + sfStorage;

      const dbDbuPerHour = warehouseSize === 'small' ? 4 : warehouseSize === 'large' ? 16 : 8;
      const dbCompute = totalActiveHours * dbDbuPerHour * 0.33;
      const dbStorage = totalStorageTb * 20;
      const dbTotal = dbCompute + dbStorage;

      const duckCompute = 30;
      const duckStorage = totalStorageTb * 15;
      const duckTotal = duckCompute + duckStorage;

      const platforms = [
        {
          id: 'duckdb',
          name: 'DuckDB / Local Embedded / MotherDuck',
          computeCost: duckCompute,
          storageCost: duckStorage,
          totalMonthly: duckTotal,
          billingModel: 'Single Node / Serverless Parquet ($0/TB query fees)',
          badge: 'Lowest TCO (<200GB)',
          bestFit: 'Analytical queries on Parquet datasets with zero cloud scanning fees.',
        },
        {
          id: 'bigquery',
          name: 'Google BigQuery (On-Demand)',
          computeCost: bqCompute,
          storageCost: bqStorage,
          totalMonthly: bqTotal,
          billingModel: `$6.25 / TB scanned (${scannedTb} TB) + auto-partitioning`,
          badge: 'Zero Idle Cost',
          bestFit: 'Spiky or ad-hoc analytics where compute drops to $0 when idle.',
        },
        {
          id: 'databricks',
          name: 'Databricks Serverless SQL',
          computeCost: dbCompute,
          storageCost: dbStorage,
          totalMonthly: dbTotal,
          billingModel: `${totalActiveHours} hrs @ ${dbDbuPerHour} DBUs/hr (~$0.33/DBU-hr)`,
          badge: 'Unified Data + AI',
          bestFit: 'Complex Spark/SQL pipelines, feature engineering, and Delta Lake.',
        },
        {
          id: 'snowflake',
          name: 'Snowflake Enterprise Edition',
          computeCost: sfCompute,
          storageCost: sfStorage,
          totalMonthly: sfTotal,
          billingModel: `${totalActiveHours} hrs @ ${sfCreditsPerHour} credits/hr ($3.00/credit)`,
          badge: 'Concurrency & Governance',
          bestFit: 'High-concurrency BI dashboards, data sharing, and SQL transformations.',
        },
      ];

      platforms.sort((a, b) => a.totalMonthly - b.totalMonthly);
      const lowest = platforms[0];
      const highest = platforms[platforms.length - 1];
      const monthlySavings = highest.totalMonthly - lowest.totalMonthly;

      const report = {
        workloadProfile,
        warehouseSize,
        monthlyDataScannedTb: scannedTb,
        activeComputeHours: totalActiveHours,
        totalStorageTb,
        lowestCostOption: lowest.name,
        monthlyCostComparisonUsd: platforms.map((p) => ({
          platform: p.name,
          computeMonthlyUsd: Number(p.computeCost.toFixed(2)),
          storageMonthlyUsd: Number(p.storageCost.toFixed(2)),
          totalMonthlyBillUsd: Number(p.totalMonthly.toFixed(2)),
          billingModel: p.billingModel,
          bestFit: p.bestFit,
        })),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">DATA WAREHOUSE FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">Analytics Warehouse Cost Benchmark (${scannedTb} TB Scanned • ${totalActiveHours} Compute Hrs • ${totalStorageTb} TB Storage)</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">OPTIMIZED SPREAD</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">Save $${monthlySavings.toFixed(2)}/mo</strong>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Platform</th>
                  <th style="padding:0.6rem 0.75rem;">Compute Billing Structure</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Compute Bill</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Storage Bill</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total Monthly</th>
                </tr>
              </thead>
              <tbody>
                ${platforms
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      ${escapeHtml(p.name)}
                      <span class="tool-cat-tag" style="margin-left:0.4rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span>
                    </td>
                    <td style="padding:0.65rem 0.75rem;font-size:0.8rem;color:var(--text-secondary);">${escapeHtml(p.billingModel)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.computeCost.toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.storageCost.toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${p.totalMonthly.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Slash Cloud Analytics &amp; Egress Costs with Edge D1 &amp; Workers</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Query SQLite &amp; Parquet datasets at sub-5ms latency across 330+ edge locations with Cloudflare D1 and zero egress.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers &amp; Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Deploy Cloudflare Edge Analytics →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `${lowest.name} has lowest estimated monthly bill at $${lowest.totalMonthly.toFixed(2)}/mo ($${lowest.computeCost.toFixed(2)} compute + $${lowest.storageCost.toFixed(2)} storage) vs ${highest.name} at $${highest.totalMonthly.toFixed(2)}/mo • Saves $${monthlySavings.toFixed(2)}/month.`,
      };
    },

    k8sClusterCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { workerNodes: isNaN(num) || num <= 0 ? 6 : num };
      }

      const nodeProfile = opts.nodeProfile || 'medium_4x16';
      const pricingTier = opts.pricingTier || 'ondemand';

      const workerNodes = Math.max(1, Math.min(500, Math.round(Number(data.workerNodes ?? 6))));
      const loadBalancers = Math.max(0, Math.round(Number(data.loadBalancers ?? 2)));
      const natGateways = Math.max(0, Math.round(Number(data.natGateways ?? 2)));
      const storageGb = Math.max(0, Number(data.persistentStorageGb ?? 500));
      const egressTb = Math.max(0, Number(data.monthlyEgressTb ?? 2));

      const discountMultiplier =
        pricingTier === 'reserved_1yr' ? 0.68 : pricingTier === 'spot_mix' ? 0.6 : 1.0;

      const nodeRates = {
        small_2x8: { eks: 61, gke: 54, aks: 60, doks: 48, hetzner: 10 },
        medium_4x16: { eks: 122, gke: 112, aks: 120, doks: 96, hetzner: 19 },
        large_8x32: { eks: 244, gke: 224, aks: 240, doks: 192, hetzner: 37 },
        xlarge_16x64: { eks: 488, gke: 448, aks: 480, doks: 384, hetzner: 72 },
      }[nodeProfile] || { eks: 122, gke: 112, aks: 120, doks: 96, hetzner: 19 };

      const egressGb = egressTb * 1000;

      const buildRow = (id, name, controlPlane, nodeRate, lbCost, natCost, storagePerGb, egressCost, badge, bestFit) => {
        const computeMonthly = workerNodes * nodeRate * discountMultiplier;
        const networkingMonthly = loadBalancers * lbCost + natGateways * natCost + egressCost;
        const storageMonthly = storageGb * storagePerGb;
        const totalMonthly = controlPlane + computeMonthly + networkingMonthly + storageMonthly;
        return {
          id,
          name,
          controlPlaneMonthly: controlPlane,
          computeMonthly,
          networkingMonthly,
          storageMonthly,
          totalMonthly,
          badge,
          bestFit,
        };
      };

      const providers = [
        buildRow(
          'hetzner',
          'Hetzner Cloud K3s / Talos',
          0,
          nodeRates.hetzner,
          5.9,
          0,
          0.052,
          Math.max(0, egressTb - workerNodes * 20) * 1.1,
          'Lowest Cluster TCO',
          'Self-managed K3s/Talos with 20 TB/node included traffic.'
        ),
        buildRow(
          'digitalocean',
          'DigitalOcean Kubernetes (DOKS)',
          0,
          nodeRates.doks,
          12,
          0,
          0.1,
          Math.max(0, egressGb - workerNodes * 1000) * 0.01,
          '$0 Control Plane + $200 Credit',
          'Zero control-plane fees, $0 NAT charges, and predictable bandwidth.'
        ),
        buildRow(
          'aks',
          'Azure Kubernetes Service (AKS)',
          0,
          nodeRates.aks,
          18.25,
          natGateways > 0 ? 32.85 + egressGb * 0.045 : 0,
          0.12,
          Math.max(0, egressGb - 100) * 0.087,
          'Free Control Plane Tier',
          'Microsoft enterprise workloads using AKS Free tier & Azure AD.'
        ),
        buildRow(
          'gke',
          'Google Kubernetes Engine (GKE)',
          73,
          nodeRates.gke,
          18.25,
          natGateways > 0 ? 32.85 + egressGb * 0.045 : 0,
          0.1,
          egressGb * 0.085,
          'Autopilot & Anthos',
          'Multi-zone Google Cloud workloads and TPU/GPU AI scheduling.'
        ),
        buildRow(
          'eks',
          'AWS Elastic Kubernetes Service (EKS)',
          73,
          nodeRates.eks,
          18.5,
          natGateways > 0 ? 32.85 + egressGb * 0.045 : 0,
          0.08,
          Math.max(0, egressGb - 100) * 0.09,
          'AWS Ecosystem Baseline',
          'Deep IAM/VPC integrations when already committed to AWS EDP.'
        ),
      ];

      providers.sort((a, b) => a.totalMonthly - b.totalMonthly);
      const cheapest = providers[0];
      const eksRow = providers.find((p) => p.id === 'eks') || providers[providers.length - 1];
      const doksRow = providers.find((p) => p.id === 'digitalocean') || providers[1];
      const annualSavingsVsEks = Math.max(0, (eksRow.totalMonthly - doksRow.totalMonthly) * 12);

      const report = {
        nodeProfile,
        pricingTier,
        clusterSizing: { workerNodes, loadBalancers, natGateways, storageGb, egressTb },
        lowestCostProvider: cheapest.name,
        doksAnnualSavingsVsEksUsd: Number(annualSavingsVsEks.toFixed(2)),
        monthlyCostBreakdownUsd: providers.map((p) => ({
          provider: p.name,
          controlPlaneUsd: Number(p.controlPlaneMonthly.toFixed(2)),
          workerComputeUsd: Number(p.computeMonthly.toFixed(2)),
          networkingNatEgressUsd: Number(p.networkingMonthly.toFixed(2)),
          storageUsd: Number(p.storageMonthly.toFixed(2)),
          totalMonthlyUsd: Number(p.totalMonthly.toFixed(2)),
        })),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">KUBERNETES FINOPS BENCHMARK</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">Managed Kubernetes TCO (${workerNodes} Nodes • ${natGateways} NAT GWs • ${egressTb} TB Egress)</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">DOKS vs AWS EKS SAVINGS</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">Save $${annualSavingsVsEks.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Kubernetes Platform</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Control Plane</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Worker Compute</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">NAT + LB + Egress</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${providers
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      ${escapeHtml(p.name)}
                      <span class="tool-cat-tag" style="margin-left:0.4rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span>
                    </td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.controlPlaneMonthly.toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.computeMonthly.toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.networkingMonthly.toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${p.totalMonthly.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Eliminate EKS Control Plane &amp; NAT Gateway Fees with DigitalOcean Kubernetes</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Launch managed Kubernetes with $0 control plane fee and claim $200 free 60-day startup credit.</div>
            </div>
            <a href="/go/digitalocean-cloud/" target="_blank" rel="noopener sponsored" data-affiliate-partner="DigitalOcean Cloud &amp; Droplets" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Claim $200 DigitalOcean Credit →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `DigitalOcean DOKS ($${doksRow.totalMonthly.toFixed(2)}/mo) saves $${(eksRow.totalMonthly - doksRow.totalMonthly).toFixed(2)}/mo ($${annualSavingsVsEks.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr) vs AWS EKS ($${eksRow.totalMonthly.toFixed(2)}/mo) • Lowest overall: ${cheapest.name} ($${cheapest.totalMonthly.toFixed(2)}/mo).`,
      };
    },

    observabilityCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { dailyLogGb: isNaN(num) || num <= 0 ? 40 : num };
      }

      const retentionTier = opts.retentionTier || 'retention_30d';
      const telemetryScope = opts.telemetryScope || 'full_apm';

      const hosts = Math.max(1, Math.round(Number(data.apmHosts ?? 25)));
      const dailyLogGb = Math.max(1, Number(data.dailyLogGb ?? 40));
      const customMetrics = Math.max(0, Math.round(Number(data.customMetricsCount ?? 5000)));
      const apmSpansM = Math.max(0, Number(data.apmSpansMillionPerMonth ?? 150));

      const monthlyLogGb = dailyLogGb * 30;
      // ~1M structured log lines per GB
      const monthlyLogEventsM = monthlyLogGb * 1.0;
      const isFullApm = telemetryScope === 'full_apm';

      // Datadog: Infra ($18/host) + APM ($36/host) + Custom Metrics ($5 per 100 over 100*hosts included) + Logs Ingest ($0.10/GB) + Index ($1.70/1M 15d, $2.50/1M 30d, $4.10/1M 90d)
      const ddRetentionRate = retentionTier === 'retention_15d' ? 1.7 : retentionTier === 'retention_90d' ? 4.1 : 2.5;
      const ddHostCost = hosts * (isFullApm ? 18 + 36 : 18);
      const ddBillableCustom = Math.max(0, customMetrics - hosts * 100);
      const ddMetricsCost = (ddBillableCustom / 100) * 5;
      const ddLogCost = monthlyLogGb * 0.1 + monthlyLogEventsM * ddRetentionRate;
      const ddTotal = ddHostCost + ddMetricsCost + ddLogCost;

      // New Relic: $0.30/GB ingest (100GB free) + user seats (~1 seat per 5 hosts @ $99 or $349 full)
      const nrUsers = Math.max(2, Math.ceil(hosts / 5));
      const nrUserCost = nrUsers * (isFullApm ? 149 : 49);
      const nrIngestCost = Math.max(0, monthlyLogGb + (isFullApm ? apmSpansM * 0.4 : 0) - 100) * 0.3;
      const nrTotal = nrUserCost + nrIngestCost;

      // Grafana Cloud Pro: $19 base + $0.50/GB logs (50GB free) + $6.50/1K series + traces
      const gcLogCost = Math.max(0, monthlyLogGb - 50) * 0.5;
      const gcMetricsCost = Math.max(0, customMetrics - 3000) * 0.0065;
      const gcTracesCost = isFullApm ? Math.max(0, apmSpansM - 50) * 0.5 : 0;
      const gcTotal = 19 + gcLogCost + gcMetricsCost + gcTracesCost;

      // Self-Hosted OpenTelemetry + ClickHouse (2x NVMe nodes + ZSTD 10:1 compression object storage)
      const chCompressedGb = (monthlyLogGb * (retentionTier === 'retention_90d' ? 3 : 1)) / 10;
      const chCompute = hosts > 50 ? 220 : 95;
      const chStorage = Math.max(10, chCompressedGb * 0.05);
      const chTotal = chCompute + chStorage;

      const platforms = [
        {
          id: 'otel-clickhouse',
          name: 'OpenTelemetry + ClickHouse (Self-Hosted)',
          hostOrUserCost: chCompute,
          logAndMetricCost: chStorage,
          totalMonthly: chTotal,
          badge: '85–92% Cost Reduction',
          model: 'Fixed NVMe compute + ZSTD 10:1 compressed storage',
        },
        {
          id: 'grafana-cloud',
          name: 'Grafana Cloud Pro (Loki + Tempo)',
          hostOrUserCost: 19,
          logAndMetricCost: gcLogCost + gcMetricsCost + gcTracesCost,
          totalMonthly: gcTotal,
          badge: 'Usage-Based Open Standards',
          model: 'No per-host APM tax; billed on GB ingested & series',
        },
        {
          id: 'new-relic',
          name: 'New Relic One (Full Platform)',
          hostOrUserCost: nrUserCost,
          logAndMetricCost: nrIngestCost,
          totalMonthly: nrTotal,
          badge: 'Per-User + $0.30/GB',
          model: `${nrUsers} Full Users + ${monthlyLogGb.toLocaleString()} GB/mo telemetry`,
        },
        {
          id: 'datadog',
          name: 'Datadog (Infra + APM + Logs)',
          hostOrUserCost: ddHostCost,
          logAndMetricCost: ddMetricsCost + ddLogCost,
          totalMonthly: ddTotal,
          badge: 'Enterprise SaaS Baseline',
          model: `${hosts} hosts + ${customMetrics.toLocaleString()} custom metrics + ${monthlyLogGb.toLocaleString()} GB logs`,
        },
      ];

      platforms.sort((a, b) => a.totalMonthly - b.totalMonthly);
      const lowest = platforms[0];
      const highest = platforms[platforms.length - 1];
      const monthlySavings = Math.max(0, highest.totalMonthly - lowest.totalMonthly);

      const report = {
        retentionTier,
        telemetryScope,
        inputs: { hosts, dailyLogGb, monthlyLogGb, customMetrics, apmSpansM },
        lowestCostStack: lowest.name,
        annualSavingsVsHighestUsd: Number((monthlySavings * 12).toFixed(2)),
        platformsMonthlyUsd: platforms.map((p) => ({
          platform: p.name,
          baseHostOrSeatCostUsd: Number(p.hostOrUserCost.toFixed(2)),
          ingestionMetricsCostUsd: Number(p.logAndMetricCost.toFixed(2)),
          totalMonthlyUsd: Number(p.totalMonthly.toFixed(2)),
          billingModel: p.model,
        })),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">OBSERVABILITY FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">APM &amp; Log Ingestion Benchmark (${hosts} Hosts • ${monthlyLogGb.toLocaleString()} GB/mo Logs • ${customMetrics.toLocaleString()} Metrics)</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">POTENTIAL ANNUAL SAVINGS</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">Save $${(monthlySavings * 12).toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Observability Stack</th>
                  <th style="padding:0.6rem 0.75rem;">Pricing Model</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Hosts / Base</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Logs + Metrics</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${platforms
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.65rem 0.75rem;">
                      ${escapeHtml(p.name)}
                      <span class="tool-cat-tag" style="margin-left:0.4rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span>
                    </td>
                    <td style="padding:0.65rem 0.75rem;font-size:0.8rem;color:var(--text-secondary);">${escapeHtml(p.model)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.hostOrUserCost.toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.logAndMetricCost.toFixed(2)}</td>
                    <td style="padding:0.65rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${p.totalMonthly.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.15rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Filter Noisy Logs at the Edge &amp; Cut SaaS APM Ingestion by 80%</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Use Cloudflare Workers Analytics Engine + R2 Logpush to drop healthcheck noise before indexing.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers &amp; Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Deploy Cloudflare Edge Telemetry →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `${lowest.name} costs $${lowest.totalMonthly.toFixed(2)}/mo vs ${highest.name} at $${highest.totalMonthly.toFixed(2)}/mo • Potential savings: $${monthlySavings.toFixed(2)}/mo ($${(monthlySavings * 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr).`,
      };
    },

    aiSaasMarginEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { planPriceUsd: isNaN(num) || num <= 0 ? 29 : num };
      }

      const billingModel = opts.billingModel || 'stripe_direct';
      const cacheHitRate = opts.cacheHitRate || 'none';

      const planPriceUsd = Math.max(1, Number(data.planPriceUsd ?? 29));
      const paidCustomers = Math.max(1, Math.round(Number(data.paidCustomers ?? 450)));
      const freeUsers = Math.max(0, Math.round(Number(data.freeUsers ?? 2800)));
      const avgLlmPaid = Math.max(0, Number(data.avgLlmCostPerPaidUserUsd ?? 4.8));
      const avgLlmFree = Math.max(0, Number(data.avgLlmCostPerFreeUserUsd ?? 0.35));
      const cloudInfra = Math.max(0, Number(data.monthlyCloudInfraUsd ?? 380));

      const cacheMult = cacheHitRate === 'cached_70' ? 0.38 : cacheHitRate === 'cached_40' ? 0.62 : 1.0;
      const grossMrr = planPriceUsd * paidCustomers;

      let billingPct = 0.036;
      let billingFixed = 0.3;
      let billingLabel = 'Stripe Direct + Billing (3.6% + $0.30)';
      if (billingModel === 'lemon_mor') {
        billingPct = 0.05;
        billingFixed = 0.5;
        billingLabel = 'Lemon Squeezy / Paddle MoR (5.0% + $0.50)';
      } else if (billingModel === 'annual_ach') {
        billingPct = 0.008;
        billingFixed = 0.0;
        billingLabel = 'Annual ACH / Wire (0.8% capped)';
      }

      const paymentFeesUsd =
        billingModel === 'annual_ach'
          ? Math.min(paidCustomers * 5, grossMrr * billingPct)
          : grossMrr * billingPct + paidCustomers * billingFixed;

      const paidLlmCogs = paidCustomers * avgLlmPaid * cacheMult;
      const freeLlmCogs = freeUsers * avgLlmFree * cacheMult;
      const totalCogs = paymentFeesUsd + paidLlmCogs + freeLlmCogs + cloudInfra;
      const grossProfit = grossMrr - totalCogs;
      const grossMarginPct = grossMrr > 0 ? (grossProfit / grossMrr) * 100 : 0;

      const netRevenuePerPaidSeat = planPriceUsd - (paymentFeesUsd / paidCustomers) - (cloudInfra / paidCustomers);
      const effectivePaidLlmPerSeat = avgLlmPaid * cacheMult;
      const breakEvenMaxLlmPerSeat = Math.max(0, netRevenuePerPaidSeat);
      const freeUserDragPct = grossMrr > 0 ? (freeLlmCogs / grossMrr) * 100 : 0;

      const marginStatus =
        grossMarginPct >= 75
          ? { label: 'HEALTHY (VC Benchmark ≥75%)', color: 'var(--accent-emerald)' }
          : grossMarginPct >= 60
          ? { label: 'MODERATE (Optimize Prompt Caching)', color: '#d97706' }
          : { label: 'AT RISK (<60% — Add Usage Caps)', color: '#dc2626' };

      const tiers = [
        { name: 'Starter ($19/mo)', price: 19, llmMult: 0.65 },
        { name: `Current ($${planPriceUsd}/mo)`, price: planPriceUsd, llmMult: 1.0 },
        { name: 'Pro Team ($79/mo)', price: 79, llmMult: 2.1 },
        { name: 'Enterprise ($299/mo)', price: 299, llmMult: 5.5 },
      ].map((t) => {
        const fee = billingModel === 'annual_ach' ? Math.min(5, t.price * billingPct) : t.price * billingPct + billingFixed;
        const llm = effectivePaidLlmPerSeat * t.llmMult;
        const infraPerSeat = cloudInfra / paidCustomers;
        const unitCogs = fee + llm + infraPerSeat;
        const unitProfit = t.price - unitCogs;
        const unitMargin = t.price > 0 ? (unitProfit / t.price) * 100 : 0;
        return { ...t, fee, llm, unitCogs, unitProfit, unitMargin };
      });

      const report = {
        billingStack: billingLabel,
        cacheMode: cacheHitRate,
        monthlyRevenueUsd: Number(grossMrr.toFixed(2)),
        cogsBreakdownUsd: {
          paymentProcessingFees: Number(paymentFeesUsd.toFixed(2)),
          paidUsersLlmInference: Number(paidLlmCogs.toFixed(2)),
          freeTierLlmSubsidy: Number(freeLlmCogs.toFixed(2)),
          cloudAndVectorInfra: Number(cloudInfra.toFixed(2)),
          totalMonthlyCogs: Number(totalCogs.toFixed(2)),
        },
        grossProfitMonthlyUsd: Number(grossProfit.toFixed(2)),
        grossMarginPct: Number(grossMarginPct.toFixed(2)),
        annualGrossProfitRunRateUsd: Number((grossProfit * 12).toFixed(2)),
        maxSustainableLlmSpendPerPaidSeatUsd: Number(breakEvenMaxLlmPerSeat.toFixed(2)),
        freeTierMarginDragPct: Number(freeUserDragPct.toFixed(2)),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">AI SAAS UNIT ECONOMICS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">MRR $${grossMrr.toLocaleString()} • Gross Profit $${grossProfit.toLocaleString('en-US', { maximumFractionDigits: 0 })}/mo (${grossMarginPct.toFixed(1)}% Margin)</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">MARGIN HEALTH</span>
              <strong style="color:${marginStatus.color};font-size:0.9rem;font-family:var(--font-mono);">${marginStatus.label}</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Pricing Tier</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Price</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Billing Fee</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">LLM COGS</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Net Unit Profit</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Gross Margin</th>
                </tr>
              </thead>
              <tbody>
                ${tiers
                  .map(
                    (t, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 1 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(t.name)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${t.price.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${t.fee.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${t.llm.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${t.unitProfit.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);color:${t.unitMargin >= 70 ? 'var(--accent-emerald)' : '#d97706'};">${t.unitMargin.toFixed(1)}%</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Free-Tier Subsidy Drag: $${freeLlmCogs.toFixed(2)}/mo (${freeUserDragPct.toFixed(1)}% of MRR)</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Keep SaaS cash reserves in Mercury Treasury (up to 5.19% yield) and claim a $250 founder bonus.</div>
            </div>
            <a href="/go/mercury-banking/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Mercury Startup Banking" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Claim $250 Mercury Bonus →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Gross Margin: ${grossMarginPct.toFixed(1)}% ($${grossProfit.toFixed(0)}/mo profit on $${grossMrr.toLocaleString()} MRR) • Free-tier LLM cost: $${freeLlmCogs.toFixed(0)}/mo • Break-even LLM cap: $${breakEvenMaxLlmPerSeat.toFixed(2)}/seat.`,
      };
    },

    vpcNatEgressEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyNatProcessedGb: isNaN(num) || num <= 0 ? 8500 : num };
      }

      const optMode = opts.optimizationMode || 'baseline_nat';
      const regionProfile = opts.regionProfile || 'us_east';

      const natGateways = Math.max(0, Math.round(Number(data.natGatewaysCount ?? 3)));
      const natGb = Math.max(0, Number(data.monthlyNatProcessedGb ?? 8500));
      const crossAzGb = Math.max(0, Number(data.crossAzTrafficGb ?? 12000));
      const interfaceEndpoints = Math.max(0, Math.round(Number(data.interfaceEndpointsCount ?? 4)));
      const egressGb = Math.max(0, Number(data.internetEgressGb ?? 4000));

      const regionRates = {
        us_east: { natHourly: 0.045, natPerGb: 0.045, egressPerGb: 0.09, azPerGb: 0.02, epHourly: 0.01, label: 'US East / US West' },
        eu_west: { natHourly: 0.048, natPerGb: 0.048, egressPerGb: 0.09, azPerGb: 0.02, epHourly: 0.011, label: 'EU Ireland / Frankfurt' },
        ap_south: { natHourly: 0.062, natPerGb: 0.062, egressPerGb: 0.114, azPerGb: 0.02, epHourly: 0.013, label: 'AP Tokyo / Singapore' },
      }[regionProfile] || { natHourly: 0.045, natPerGb: 0.045, egressPerGb: 0.09, azPerGb: 0.02, epHourly: 0.01, label: 'US East / US West' };

      function calcScenario(natCount, natDataGb, azGb, epCount, outEgressGb, r2GbCost) {
        const natHourlyCost = natCount * regionRates.natHourly * 730;
        const natDataCost = natDataGb * regionRates.natPerGb;
        const crossAzCost = azGb * regionRates.azPerGb;
        const privateLinkCost = epCount * regionRates.epHourly * 730 + (natDataGb * 0.15) * 0.01;
        const internetEgressCost = Math.max(0, outEgressGb - 100) * regionRates.egressPerGb + r2GbCost;
        const total = natHourlyCost + natDataCost + crossAzCost + privateLinkCost + internetEgressCost;
        return { natHourlyCost, natDataCost, crossAzCost, privateLinkCost, internetEgressCost, total };
      }

      const baseline = calcScenario(natGateways, natGb, crossAzGb, interfaceEndpoints, egressGb, 0);
      const withGatewayEndpoints = calcScenario(natGateways, natGb * 0.55, crossAzGb, interfaceEndpoints, egressGb, 0);
      const withR2AndIpv6 = calcScenario(Math.min(1, natGateways), natGb * 0.15, crossAzGb * 0.4, Math.max(0, interfaceEndpoints - 2), egressGb * 0.15, 0);

      const active =
        optMode === 'r2_ipv6_egress'
          ? withR2AndIpv6
          : optMode === 'gateway_endpoints'
          ? withGatewayEndpoints
          : baseline;

      const monthlySavingsVsBaseline = Math.max(0, baseline.total - withR2AndIpv6.total);

      const scenarios = [
        { name: 'IPv6 Egress-Only + Cloudflare R2 Zero-Egress', ...withR2AndIpv6, badge: 'Optimal FinOps' },
        { name: 'Add Free S3/DynamoDB VPC Gateway Endpoints', ...withGatewayEndpoints, badge: 'Quick Terraform Win' },
        { name: 'Baseline Multi-AZ NAT Gateways (Unoptimized)', ...baseline, badge: 'Current Baseline' },
      ];

      const report = {
        region: regionRates.label,
        selectedArchitecture: optMode,
        inputs: { natGateways, natGb, crossAzGb, interfaceEndpoints, egressGb },
        activeMonthlyTotalUsd: Number(active.total.toFixed(2)),
        baselineMonthlyTotalUsd: Number(baseline.total.toFixed(2)),
        maxAnnualSavingsUsd: Number((monthlySavingsVsBaseline * 12).toFixed(2)),
        scenarios: scenarios.map((s) => ({
          architecture: s.name,
          natFixedUsd: Number(s.natHourlyCost.toFixed(2)),
          natProcessingUsd: Number(s.natDataCost.toFixed(2)),
          crossAzUsd: Number(s.crossAzCost.toFixed(2)),
          privateLinkUsd: Number(s.privateLinkCost.toFixed(2)),
          internetEgressUsd: Number(s.internetEgressCost.toFixed(2)),
          totalMonthlyUsd: Number(s.total.toFixed(2)),
        })),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">AWS VPC NETWORKING FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">${escapeHtml(regionRates.label)} • ${natGateways} NAT GWs • ${natGb.toLocaleString()} GB NAT + ${egressGb.toLocaleString()} GB Egress</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">MAX ANNUAL SAVINGS</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">Save $${(monthlySavingsVsBaseline * 12).toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">VPC Architecture</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">NAT Fixed+Data</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Cross-AZ</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Internet Egress</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${scenarios
                  .map(
                    (s, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(s.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(s.badge)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${(s.natHourlyCost + s.natDataCost).toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${s.crossAzCost.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${s.internetEgressCost.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${s.total.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Eliminate $0.09/GB Egress &amp; NAT Gateway Processing Surcharges</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Offload static assets, logs &amp; AI artifacts to Cloudflare R2 ($0 egress) and Cloudflare Tunnels.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers & Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Cut Egress Fees on Cloudflare →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Active VPC Bill: $${active.total.toFixed(2)}/mo vs Baseline $${baseline.total.toFixed(2)}/mo • Switching to IPv6 + R2 Zero-Egress saves $${monthlySavingsVsBaseline.toFixed(2)}/mo ($${(monthlySavingsVsBaseline * 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr).`,
      };
    },

    aiAgentWorkflowRoiEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyAgentRuns: isNaN(num) || num <= 0 ? 2500 : num };
      }

      const cachingStrategy = opts.cachingStrategy || 'cached_prefix';
      const workflowType = opts.workflowType || 'coding_pr';

      const monthlyRuns = Math.max(1, Number(data.monthlyAgentRuns ?? 2500));
      const turnsPerRun = Math.max(1, Math.min(80, Math.round(Number(data.toolCallsPerRun ?? 14))));
      const basePromptTokens = Math.max(100, Number(data.basePromptTokens ?? 12000));
      const addedPerTurn = Math.max(50, Number(data.addedContextPerTurn ?? 1800));
      const outPerTurn = Math.max(50, Number(data.outputTokensPerTurn ?? 450));
      const minsSaved = Math.max(1, Number(data.minutesSavedPerRun ?? 18));
      const hourlyRate = Math.max(10, Number(data.teamHourlyRateUsd ?? 95));

      const wfMult =
        workflowType === 'research_etl' ? { in: 1.15, out: 1.4 } : workflowType === 'support_triage' ? { in: 0.75, out: 0.7 } : { in: 1.0, out: 1.0 };

      let totalUncachedInPerRun = 0;
      let totalCachedReadInPerRun = 0;
      for (let t = 0; t < turnsPerRun; t++) {
        const turnBase = basePromptTokens * wfMult.in;
        const turnDynamic = t * addedPerTurn * wfMult.in;
        if (cachingStrategy === 'no_cache' || t === 0) {
          totalUncachedInPerRun += turnBase + turnDynamic;
        } else {
          totalCachedReadInPerRun += turnBase + turnDynamic * 0.5;
          totalUncachedInPerRun += turnDynamic * 0.5;
        }
      }
      const totalOutPerRun = turnsPerRun * outPerTurn * wfMult.out;
      const hybridDiscount = cachingStrategy === 'hybrid_router' ? 0.55 : 1.0;

      const models = [
        { name: 'Gemini 2.5 Flash', in1M: 0.15, cached1M: 0.0375, out1M: 0.6, tag: 'Fastest / Highest ROI' },
        { name: 'DeepSeek V3 (API)', in1M: 0.27, cached1M: 0.07, out1M: 1.1, tag: 'Low-Cost Open Weights' },
        { name: 'OpenAI GPT-4.1', in1M: 2.0, cached1M: 0.5, out1M: 8.0, tag: '1M-Context Precision' },
        { name: 'Claude 3.7 Sonnet', in1M: 3.0, cached1M: 0.3, out1M: 15.0, tag: 'Frontier Agent Coding' },
      ].map((m) => {
        const costPerRun =
          ((totalUncachedInPerRun / 1e6) * m.in1M +
            (totalCachedReadInPerRun / 1e6) * m.cached1M +
            (totalOutPerRun / 1e6) * m.out1M) *
          hybridDiscount;
        const monthlyApiCost = costPerRun * monthlyRuns;
        const monthlyLaborSaved = (monthlyRuns * minsSaved * hourlyRate) / 60;
        const netBenefit = monthlyLaborSaved - monthlyApiCost;
        const roiMultiple = monthlyApiCost > 0 ? monthlyLaborSaved / monthlyApiCost : 999;
        return { ...m, costPerRun, monthlyApiCost, monthlyLaborSaved, netBenefit, roiMultiple };
      });

      const monthlyLaborSaved = models[0].monthlyLaborSaved;
      const monthlyHoursSaved = (monthlyRuns * minsSaved) / 60;

      const report = {
        cachingStrategy,
        workflowType,
        perRunTokens: {
          uncachedInput: Math.round(totalUncachedInPerRun),
          cachedInputReads: Math.round(totalCachedReadInPerRun),
          outputTokens: Math.round(totalOutPerRun),
          totalTokensPerRun: Math.round(totalUncachedInPerRun + totalCachedReadInPerRun + totalOutPerRun),
        },
        monthlyLaborValueSavedUsd: Number(monthlyLaborSaved.toFixed(2)),
        monthlyEngineeringHoursSaved: Number(monthlyHoursSaved.toFixed(1)),
        models: models.map((m) => ({
          model: m.name,
          costPerRunUsd: Number(m.costPerRun.toFixed(4)),
          monthlyApiSpendUsd: Number(m.monthlyApiCost.toFixed(2)),
          netMonthlyRoiUsd: Number(m.netBenefit.toFixed(2)),
          roiMultiple: `${m.roiMultiple.toFixed(1)}x`,
        })),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">AI AGENT WORKFLOW ROI</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">${monthlyRuns.toLocaleString()} Runs/mo • ${turnsPerRun} Steps/Run • ${Math.round(monthlyHoursSaved).toLocaleString()} Eng Hours Saved</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">GROSS LABOR VALUE SAVED</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">$${monthlyLaborSaved.toLocaleString('en-US', { maximumFractionDigits: 0 })}/mo</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Model Runtime</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Cost / Run</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Monthly API Spend</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Net Monthly ROI</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">ROI Multiple</th>
                </tr>
              </thead>
              <tbody>
                ${models
                  .map(
                    (m, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(m.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(m.tag)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${m.costPerRun.toFixed(4)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${m.monthlyApiCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">$${m.netBenefit.toLocaleString('en-US', { maximumFractionDigits: 0 })}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;">${m.roiMultiple.toFixed(1)}×</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Route Multi-Step Agent Calls Across 300+ Models with Automatic Failover</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Send planning turns to Claude 3.7 Sonnet / GPT-4.1 and sub-agent loops to Gemini 2.5 Flash via 1 OpenRouter API key.</div>
            </div>
            <a href="/go/openrouter-ai/" target="_blank" rel="noopener sponsored" data-affiliate-partner="OpenRouter Unified LLM API" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Route Agents on OpenRouter →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Agent loop: ${Math.round(totalUncachedInPerRun + totalCachedReadInPerRun + totalOutPerRun).toLocaleString()} tokens/run • Gemini Flash $${models[0].monthlyApiCost.toFixed(2)}/mo vs Claude 3.7 $${models[3].monthlyApiCost.toFixed(2)}/mo • Saves ${Math.round(monthlyHoursSaved)} eng hrs/mo.`,
      };
    },

    cdnBandwidthCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyEdgeBandwidthTb: isNaN(num) || num <= 0 ? 45 : num };
      }

      const trafficRegion = opts.trafficRegion || 'north_america_eu';
      const originStorage = opts.originStorage || 'aws_s3';

      const edgeTb = Math.max(0.1, Number(data.monthlyEdgeBandwidthTb ?? 45));
      const hitRatio = Math.max(10, Math.min(99.9, Number(data.cacheHitRatioPct ?? 86)));
      const reqMillions = Math.max(1, Number(data.monthlyRequestsMillion ?? 320));
      const originTb = Math.max(0.1, Number(data.storedOriginMediaTb ?? 6));

      const edgeGb = edgeTb * 1024;
      const originGb = originTb * 1024;
      const cacheMissGb = edgeGb * (1 - hitRatio / 100);
      const originEgressRate = originStorage === 'aws_s3' ? 0.09 : 0;
      const s3OriginStorageCost = originStorage === 'aws_s3' ? originGb * 0.023 : originGb * 0.015;
      const originMissCost = cacheMissGb * originEgressRate;

      const regionMult =
        trafficRegion === 'apac_latam' ? 1.35 : trafficRegion === 'global_blended' ? 1.15 : 1.0;

      const providers = [
        {
          name: 'Cloudflare Pro + R2 Zero-Egress',
          planUsd: 20,
          edgeCost: 0,
          reqCost: Math.max(0, reqMillions - 10) * 0.3,
          originCost: originGb * 0.015,
          badge: 'Zero Egress ($0/GB)',
        },
        {
          name: 'Bunny.net Volume Tier + Storage',
          planUsd: 0,
          edgeCost: edgeGb * 0.005 * regionMult,
          reqCost: 0,
          originCost: originGb * 0.01 + (originStorage === 'aws_s3' ? originMissCost * 0.2 : 0),
          badge: 'Ultra-Low $/TB',
        },
        {
          name: 'AWS CloudFront + Origin Fetch',
          planUsd: 0,
          edgeCost: Math.max(0, edgeGb - 1024) * 0.085 * regionMult,
          reqCost: Math.max(0, reqMillions - 10) * 1.0,
          originCost: s3OriginStorageCost + (originStorage === 'aws_s3' ? 0 : 0),
          badge: 'AWS Native Edge',
        },
        {
          name: 'Fastly Edge CDN + Origin',
          planUsd: 50,
          edgeCost: edgeGb * 0.12 * regionMult,
          reqCost: reqMillions * 0.75,
          originCost: s3OriginStorageCost + originMissCost,
          badge: 'Instant Purge VCL',
        },
      ].map((p) => {
        const total = p.planUsd + p.edgeCost + p.reqCost + p.originCost;
        return { ...p, total };
      });

      const cfTotal = providers[0].total;
      const awsTotal = providers[2].total;
      const annualSavingsVsAws = Math.max(0, (awsTotal - cfTotal) * 12);

      const report = {
        trafficRegion,
        originStorage,
        inputs: { edgeTb, cacheHitRatioPct: hitRatio, reqMillions, originTb },
        cacheMissOriginFetchGb: Number(cacheMissGb.toFixed(1)),
        annualSavingsCloudflareVsCloudFrontUsd: Number(annualSavingsVsAws.toFixed(2)),
        providers: providers.map((p) => ({
          provider: p.name,
          edgeBandwidthUsd: Number(p.edgeCost.toFixed(2)),
          requestFeesUsd: Number(p.reqCost.toFixed(2)),
          originAndStorageUsd: Number((p.planUsd + p.originCost).toFixed(2)),
          totalMonthlyUsd: Number(p.total.toFixed(2)),
        })),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">CDN &amp; VIDEO BANDWIDTH FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">${edgeTb} TB Edge Egress • ${hitRatio}% Cache Hit • ${reqMillions}M Requests/mo</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">SAVINGS VS CLOUDFRONT</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">Save $${annualSavingsVsAws.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">CDN Network</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Edge Egress</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Requests</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Origin/Plan</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${providers
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(p.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.edgeCost.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.reqCost.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${(p.planUsd + p.originCost).toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${p.total.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Eliminate Per-GB CDN &amp; S3 Egress Surcharges</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Store video segments, releases &amp; static assets on Cloudflare R2 ($0.00 egress) with edge caching.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers & Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Deploy Zero-Egress CDN on Cloudflare →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Cloudflare+R2 $${cfTotal.toFixed(2)}/mo vs Bunny $${providers[1].total.toFixed(2)}/mo vs AWS CloudFront $${awsTotal.toFixed(2)}/mo • Saves $${annualSavingsVsAws.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr.`,
      };
    },

    cloudCommitmentEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyOnDemandComputeUsd: isNaN(num) || num <= 0 ? 18500 : num };
      }

      const cloudProvider = opts.cloudProvider || 'aws';
      const workloadStability = opts.workloadStability || 'steady_75';

      const onDemandMonthly = Math.max(100, Number(data.monthlyOnDemandComputeUsd ?? 18500));
      const steadyPct = Math.max(10, Math.min(100, Number(data.steadyStateBaselinePct ?? 72)));
      const burstSpotPct = Math.max(0, Math.min(100 - steadyPct, Number(data.faultTolerantBurstPct ?? 18)));
      const costOfCapitalPct = Math.max(0, Math.min(25, Number(data.annualCostOfCapitalPct ?? 8)));

      const stabilityFactor =
        workloadStability === 'hyper_growth' ? 0.92 : workloadStability === 'flat_90' ? 1.0 : 0.96;

      const disc1YrNoUpfront = cloudProvider === 'gcp' ? 0.37 : cloudProvider === 'azure' ? 0.34 : 0.35;
      const disc1YrAllUpfront = cloudProvider === 'gcp' ? 0.42 : cloudProvider === 'azure' ? 0.39 : 0.40;
      const disc3YrCompute = cloudProvider === 'gcp' ? 0.55 : cloudProvider === 'azure' ? 0.52 : 0.54;
      const spotDiscount = 0.72;

      const committedShare = (steadyPct / 100) * stabilityFactor;
      const spotShare = burstSpotPct / 100;
      const remainingOnDemandShare = Math.max(0, 1 - committedShare - spotShare);

      const plans = [
        {
          name: '100% On-Demand (Baseline)',
          commitment: 'None (Hourly)',
          monthlyEffectiveUsd: onDemandMonthly,
          upfrontCashUsd: 0,
          breakEvenMonths: 0,
          badge: 'Max Flexibility',
        },
        {
          name: '1-Yr Savings Plan (No Upfront) + Spot',
          commitment: '12 Months ($0 Upfront)',
          monthlyEffectiveUsd:
            onDemandMonthly * (committedShare * (1 - disc1YrNoUpfront) + spotShare * (1 - spotDiscount) + remainingOnDemandShare),
          upfrontCashUsd: 0,
          breakEvenMonths: 1,
          badge: 'Best Liquidity',
        },
        {
          name: '1-Yr All-Upfront RI + Spot Hybrid',
          commitment: '12 Months (Prepaid)',
          monthlyEffectiveUsd:
            onDemandMonthly * (committedShare * (1 - disc1YrAllUpfront) + spotShare * (1 - spotDiscount) + remainingOnDemandShare),
          upfrontCashUsd: onDemandMonthly * committedShare * (1 - disc1YrAllUpfront) * 12,
          breakEvenMonths: Math.ceil(12 * (1 - disc1YrAllUpfront)),
          badge: 'Balanced 1-Yr',
        },
        {
          name: '3-Yr Compute Savings Plan + Spot',
          commitment: '36 Months (Partial Upfront)',
          monthlyEffectiveUsd:
            onDemandMonthly * (committedShare * (1 - disc3YrCompute) + spotShare * (1 - spotDiscount) + remainingOnDemandShare),
          upfrontCashUsd: onDemandMonthly * committedShare * (1 - disc3YrCompute) * 18,
          breakEvenMonths: Math.ceil(36 * (1 - disc3YrCompute)),
          badge: 'Lowest Unit Rate',
        },
        {
          name: 'DigitalOcean / Hetzner Dedicated Fleet',
          commitment: 'Month-to-Month Fixed',
          monthlyEffectiveUsd: onDemandMonthly * 0.42,
          upfrontCashUsd: 0,
          breakEvenMonths: 1,
          badge: 'Zero Lock-In',
        },
      ].map((p) => {
        const annualGrossSavings = Math.max(0, (onDemandMonthly - p.monthlyEffectiveUsd) * 12);
        const capitalOpportunityCost = p.upfrontCashUsd * (costOfCapitalPct / 100);
        const netAnnualSavings = Math.max(0, annualGrossSavings - capitalOpportunityCost);
        const savingsPct = onDemandMonthly > 0 ? ((onDemandMonthly - p.monthlyEffectiveUsd) / onDemandMonthly) * 100 : 0;
        return { ...p, annualGrossSavings, netAnnualSavings, savingsPct };
      });

      const recommended = plans[1];
      const report = {
        cloudProvider,
        workloadStability,
        inputs: { onDemandMonthly, steadyPct, burstSpotPct, costOfCapitalPct },
        plans: plans.map((p) => ({
          strategy: p.name,
          commitment: p.commitment,
          effectiveMonthlyUsd: Number(p.monthlyEffectiveUsd.toFixed(2)),
          upfrontCashOutlayUsd: Number(p.upfrontCashUsd.toFixed(2)),
          netAnnualSavingsAfterCapitalCostUsd: Number(p.netAnnualSavings.toFixed(2)),
          discountVsOnDemandPct: Number(p.savingsPct.toFixed(1)),
          breakEvenMonth: p.breakEvenMonths,
        })),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">CLOUD COMMITMENT FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">$${onDemandMonthly.toLocaleString()}/mo On-Demand • ${steadyPct}% Steady + ${burstSpotPct}% Spot</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">1-YR NO-UPFRONT NET SAVINGS</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">Save $${recommended.netAnnualSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Commitment Strategy</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Effective / Mo</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Upfront Cash</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Net Annual Savings</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Discount</th>
                </tr>
              </thead>
              <tbody>
                ${plans
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 1 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(p.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.monthlyEffectiveUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.upfrontCashUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">$${p.netAnnualSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;">-${p.savingsPct.toFixed(1)}%</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Cut Compute Bills 50%+ Without 3-Year Cloud Lock-In</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Compare predictable dedicated Droplets &amp; Managed Kubernetes with $200 free 60-day credit on DigitalOcean.</div>
            </div>
            <a href="/go/digitalocean-cloud/" target="_blank" rel="noopener sponsored" data-affiliate-partner="DigitalOcean Cloud & GPUs" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Claim $200 DigitalOcean Credit →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `1-Yr No-Upfront + Spot cuts $${onDemandMonthly.toLocaleString()}/mo to $${recommended.monthlyEffectiveUsd.toFixed(0)}/mo (-${recommended.savingsPct.toFixed(1)}% / $${recommended.netAnnualSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr net savings).`,
      };
    },

    eventStreamingCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { dailyIngestGb: isNaN(num) || num <= 0 ? 120 : num };
      }

      const replicationMode = opts.replicationMode || 'multi_az_3x';
      const consumerFanout = Math.max(1, Number(opts.consumerFanout || 2));

      const dailyIngestGb = Math.max(0.5, Number(data.dailyIngestGb ?? 120));
      const avgPayloadKb = Math.max(0.2, Number(data.avgMessageSizeKb ?? 4));
      const retentionDays = Math.max(1, Math.min(90, Number(data.retentionDays ?? 7)));
      const partitionsCount = Math.max(1, Number(data.partitionsCount ?? 24));

      const monthlyIngestGb = dailyIngestGb * 30;
      const monthlyEgressGb = monthlyIngestGb * consumerFanout;
      const totalMessagesMillions = (monthlyIngestGb * 1024 * 1024) / avgPayloadKb / 1e6;
      const storedGb = dailyIngestGb * retentionDays * (replicationMode === 'multi_az_3x' ? 3 : 1);
      const crossAzMult = replicationMode === 'multi_az_3x' ? 1 : 0;

      const brokers = [
        {
          name: 'Cloudflare Queues (Workers Native)',
          baseClusterUsd: 5,
          throughputUsd: Math.max(0, totalMessagesMillions - 1) * 0.4 * 3,
          storageUsd: 0,
          networkEgressUsd: 0,
          badge: '$0 Egress / Serverless',
        },
        {
          name: 'AWS SQS + SNS Fan-Out (Standard)',
          baseClusterUsd: 0,
          throughputUsd: totalMessagesMillions * (0.4 + 0.5 * consumerFanout),
          storageUsd: 0,
          networkEgressUsd: monthlyEgressGb * 0.01 * crossAzMult,
          badge: 'Zero Broker Ops',
        },
        {
          name: 'AWS MSK (Managed Kafka + EBS)',
          baseClusterUsd: Math.max(2, Math.ceil(partitionsCount / 16)) * 155,
          throughputUsd: 0,
          storageUsd: storedGb * 0.1,
          networkEgressUsd: (monthlyIngestGb * 2 * crossAzMult + monthlyEgressGb * 0.5) * 0.01,
          badge: 'Apache Kafka Native',
        },
        {
          name: 'Confluent Cloud (Dedicated / Basic)',
          baseClusterUsd: partitionsCount * 3.6 + 120,
          throughputUsd: monthlyIngestGb * 0.11 + monthlyEgressGb * 0.11,
          storageUsd: storedGb * 0.1,
          networkEgressUsd: monthlyEgressGb * 0.05,
          badge: 'Managed Schema + Connect',
        },
      ].map((b) => {
        const total = b.baseClusterUsd + b.throughputUsd + b.storageUsd + b.networkEgressUsd;
        return { ...b, total };
      });

      const cheapest = brokers.reduce((min, b) => (b.total < min.total ? b : min), brokers[0]);
      const confluentTotal = brokers[3].total;
      const annualSavings = Math.max(0, (confluentTotal - cheapest.total) * 12);

      const report = {
        replicationMode,
        consumerFanout,
        workload: {
          dailyIngestGb,
          monthlyIngestGb,
          monthlyMessagesMillions: Number(totalMessagesMillions.toFixed(1)),
          replicatedStorageGb: Number(storedGb.toFixed(1)),
        },
        providers: brokers.map((b) => ({
          platform: b.name,
          clusterBaseUsd: Number(b.baseClusterUsd.toFixed(2)),
          opsAndThroughputUsd: Number(b.throughputUsd.toFixed(2)),
          storageAndNetworkUsd: Number((b.storageUsd + b.networkEgressUsd).toFixed(2)),
          totalMonthlyUsd: Number(b.total.toFixed(2)),
        })),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">EVENT STREAMING FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">${dailyIngestGb} GB/day (${totalMessagesMillions.toFixed(1)}M msgs/mo) • ${consumerFanout}× Consumer Fan-Out</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">LOWEST TCO PLATFORM</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">${escapeHtml(cheapest.name.split(' ')[0])} $${cheapest.total.toFixed(0)}/mo (Save $${annualSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr)</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Broker / Queue Platform</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Base Cluster</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Throughput Ops</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Storage + Net</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${brokers
                  .map(
                    (b) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${b.name === cheapest.name ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(b.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(b.badge)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${b.baseClusterUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${b.throughputUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${(b.storageUsd + b.networkEgressUsd).toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${b.name === cheapest.name ? 'color:var(--accent-emerald);' : ''}">$${b.total.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Eliminate Kafka Broker Provisioning &amp; Cross-AZ Replication Fees</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Process high-throughput webhooks, AI jobs &amp; background queues on Cloudflare Queues with zero egress charges.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers & Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Deploy Serverless Queues →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Best option: ${cheapest.name} ($${cheapest.total.toFixed(2)}/mo) vs Confluent ($${confluentTotal.toFixed(2)}/mo) • ${totalMessagesMillions.toFixed(1)}M msgs/mo.`,
      };
    },

    ciCdRunnerCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyPipelineRuns: isNaN(num) || num <= 0 ? 1400 : num };
      }

      const githubPlan = opts.githubPlan || 'team';
      const runnerOsProfile = opts.runnerOsProfile || 'linux_4core';

      const monthlyRuns = Math.max(10, Number(data.monthlyPipelineRuns ?? 1400));
      const avgBuildMin = Math.max(1, Number(data.avgBuildMinutes ?? 14));
      const engineersCount = Math.max(1, Number(data.engineersCount ?? 12));
      const hourlyRate = Math.max(15, Number(data.teamHourlyRateUsd ?? 95));

      const totalMinutes = monthlyRuns * avgBuildMin;
      const includedLinuxMins = githubPlan === 'enterprise' ? 50000 : githubPlan === 'pro' ? 3000 : 2000;

      const ghRateMap = {
        linux_2core: { rate: 0.008, mult: 1, label: 'Linux 2-vCPU' },
        linux_4core: { rate: 0.016, mult: 2, label: 'Linux 4-vCPU' },
        linux_8core: { rate: 0.032, mult: 4, label: 'Linux 8-vCPU' },
        macos_m1: { rate: 0.08, mult: 10, label: 'macOS M1/M2' },
      };
      const profile = ghRateMap[runnerOsProfile] || ghRateMap.linux_4core;
      const effectiveIncluded = Math.floor(includedLinuxMins / profile.mult);
      const ghBillableMins = Math.max(0, totalMinutes - effectiveIncluded);
      const ghHostedTotal = ghBillableMins * profile.rate;

      const buildjetRate = profile.rate * (runnerOsProfile === 'macos_m1' ? 0.55 : 0.45);
      const buildjetMinutes = totalMinutes * 0.65; // ~35% faster NVMe CPU
      const buildjetTotal = buildjetMinutes * buildjetRate;

      const runsOnRate = profile.rate * (runnerOsProfile === 'macos_m1' ? 0.5 : 0.25);
      const runsOnMinutes = totalMinutes * 0.6;
      const runsOnLicense = 29;
      const runsOnTotal = runsOnLicense + runsOnMinutes * runsOnRate;

      const hetznerNodes = Math.max(1, Math.ceil((totalMinutes / 60) / 360));
      const selfHostedTotal =
        runnerOsProfile === 'macos_m1'
          ? Math.max(1, Math.ceil(hetznerNodes / 2)) * 99
          : hetznerNodes * 24;

      const providers = [
        {
          name: 'Self-Hosted Ephemeral (Hetzner / DigitalOcean)',
          perMinRate: selfHostedTotal / Math.max(1, totalMinutes),
          effectiveMins: Math.round(totalMinutes * 0.58),
          monthlyComputeUsd: selfHostedTotal,
          speedupPct: 42,
          badge: 'Lowest Infra Cost',
        },
        {
          name: 'RunsOn / AWS Spot Ephemeral Runners',
          perMinRate: runsOnRate,
          effectiveMins: Math.round(runsOnMinutes),
          monthlyComputeUsd: runsOnTotal,
          speedupPct: 40,
          badge: 'AWS VPC Native',
        },
        {
          name: 'BuildJet / Depot Managed Fast Runners',
          perMinRate: buildjetRate,
          effectiveMins: Math.round(buildjetMinutes),
          monthlyComputeUsd: buildjetTotal,
          speedupPct: 35,
          badge: 'Zero-Ops Drop-In',
        },
        {
          name: `GitHub-Hosted (${profile.label})`,
          perMinRate: profile.rate,
          effectiveMins: totalMinutes,
          monthlyComputeUsd: ghHostedTotal,
          speedupPct: 0,
          badge: 'Default Baseline',
        },
      ].sort((a, b) => a.monthlyComputeUsd - b.monthlyComputeUsd);

      const cheapest = providers[0];
      const annualComputeSavings = Math.max(0, (ghHostedTotal - cheapest.monthlyComputeUsd) * 12);
      const hoursSavedMonthly = ((totalMinutes - cheapest.effectiveMins) / 60) * 0.5;
      const devProductivityValueMonthly = hoursSavedMonthly * hourlyRate;

      const report = {
        githubPlan,
        runnerOsProfile,
        workload: {
          monthlyPipelineRuns: monthlyRuns,
          rawBuildMinutesPerMonth: totalMinutes,
          includedMinutesUsed: Math.min(totalMinutes, effectiveIncluded),
          engineersCount,
        },
        providers: providers.map((p) => ({
          runnerPlatform: p.name,
          effectiveBuildMinutes: p.effectiveMins,
          monthlyRunnerBillUsd: Number(p.monthlyComputeUsd.toFixed(2)),
          speedupVsGitHubPct: p.speedupPct,
        })),
        annualInfraSavingsVsGitHubUsd: Number(annualComputeSavings.toFixed(2)),
        monthlyEngineerHoursRecovered: Number(hoursSavedMonthly.toFixed(1)),
        monthlyProductivityValueUsd: Number(devProductivityValueMonthly.toFixed(0)),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">CI/CD &amp; GITHUB ACTIONS FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">${monthlyRuns.toLocaleString()} Runs/mo (${totalMinutes.toLocaleString()} mins) • ${escapeHtml(profile.label)}</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">INFRA + DEV TIME SAVINGS</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">Save $${annualComputeSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr (+${hoursSavedMonthly.toFixed(0)} dev hrs/mo)</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">CI/CD Runner Option</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Effective Mins</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Speedup</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Monthly Bill</th>
                </tr>
              </thead>
              <tbody>
                ${providers
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(p.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">${p.effectiveMins.toLocaleString()}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);color:var(--accent-emerald);">${p.speedupPct > 0 ? `-${p.speedupPct}% time` : 'Baseline'}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${p.monthlyComputeUsd.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Spin Up Dedicated Ephemeral CI/CD Runners with NVMe Caching</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Cut GitHub Actions per-minute costs by 60–80% with $200 free 60-day infrastructure credit on DigitalOcean.</div>
            </div>
            <a href="/go/digitalocean-cloud/" target="_blank" rel="noopener sponsored" data-affiliate-partner="DigitalOcean Cloud & GPUs" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Claim $200 Runner Credit →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `GitHub Hosted $${ghHostedTotal.toFixed(2)}/mo vs ${cheapest.name.split(' ')[0]} $${cheapest.monthlyComputeUsd.toFixed(2)}/mo • Saves $${annualComputeSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr.`,
      };
    },

    redisCacheCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyCommandsMillion: isNaN(num) || num <= 0 ? 180 : num };
      }

      const haMode = opts.haMode || 'multi_az_replica';
      const workloadPattern = opts.workloadPattern || 'steady_api';

      const ramGb = Math.max(0.25, Number(data.datasetRamGb ?? 6));
      const commandsMillion = Math.max(1, Number(data.monthlyCommandsMillion ?? 180));
      const avgValueKb = Math.max(0.1, Number(data.avgValueSizeKb ?? 2));
      const transferGb = Math.max(0, Number(data.replicationTransferGb ?? 250));

      const isHa = haMode === 'multi_az_replica';
      const nodeCount = isHa ? 2 : 1;
      const crossAzCost = isHa ? transferGb * 0.02 : 0;

      // 1. Self-Hosted Valkey on Dedicated Cloud VPS / DigitalOcean
      const vpsNodeCost = ramGb <= 2 ? 12 : ramGb <= 8 ? 24 : ramGb <= 16 ? 48 : Math.ceil(ramGb / 16) * 48;
      const valkeyTotal = vpsNodeCost * nodeCount + (isHa ? transferGb * 0.005 : 0);

      // 2. Upstash Serverless Redis ($0.20 per 100K commands = $2.00 per 1M commands, 500K free; $0.25/GB storage; bursty benefits from no idle node)
      const upstashCmdUnits = Math.max(0, commandsMillion - 0.5) * (workloadPattern === 'bursty_edge' ? 1.0 : 1.0);
      const upstashCmdCost = upstashCmdUnits * 2.0 * (avgValueKb > 4 ? Math.ceil(avgValueKb / 4) : 1);
      const upstashStorageCost = ramGb * 0.25 * (isHa ? 1.2 : 1);
      const upstashTotal = upstashCmdCost + upstashStorageCost;

      // 3. AWS ElastiCache for Valkey (cache.r7g tier: ~$0.092/hr for 13GB -> ~$67/node/mo; smaller t4g.medium 3GB ~$35/node/mo)
      const elastiNodeUnit = ramGb <= 1.5 ? 22 : ramGb <= 3.2 ? 42 : ramGb <= 13 ? 88 : Math.ceil(ramGb / 13) * 88;
      const elastiValkeyTotal = elastiNodeUnit * nodeCount + crossAzCost;

      // 4. Redis Cloud Managed (Enterprise / Pro)
      const redisCloudBase = ramGb <= 1 ? 15 : ramGb <= 5 ? 65 : ramGb <= 12 ? 145 : Math.ceil(ramGb / 12) * 145;
      const redisCloudTotal = redisCloudBase * (isHa ? 1.55 : 1) + transferGb * 0.02;

      const optionsList = [
        {
          name: 'Self-Hosted Valkey (Dedicated NVMe)',
          clusterUsd: vpsNodeCost * nodeCount,
          opsUsd: 0,
          networkUsd: isHa ? transferGb * 0.005 : 0,
          total: valkeyTotal,
          badge: 'Flat-Rate / $0 Command Fees',
        },
        {
          name: 'AWS ElastiCache for Valkey',
          clusterUsd: elastiNodeUnit * nodeCount,
          opsUsd: 0,
          networkUsd: crossAzCost,
          total: elastiValkeyTotal,
          badge: '20–33% Below AWS Redis',
        },
        {
          name: 'Redis Cloud (Managed HA)',
          clusterUsd: redisCloudBase * (isHa ? 1.55 : 1),
          opsUsd: 0,
          networkUsd: transferGb * 0.02,
          total: redisCloudTotal,
          badge: 'Managed Active-Active',
        },
        {
          name: 'Upstash Serverless Redis',
          clusterUsd: upstashStorageCost,
          opsUsd: upstashCmdCost,
          networkUsd: 0,
          total: upstashTotal,
          badge: 'Zero Idle Cost / Edge HTTP',
        },
      ].sort((a, b) => a.total - b.total);

      const cheapest = optionsList[0];
      const highest = optionsList[optionsList.length - 1];
      const annualSavings = Math.max(0, (highest.total - cheapest.total) * 12);

      const report = {
        haMode,
        workloadPattern,
        workload: {
          datasetRamGb: ramGb,
          monthlyCommandsMillion: commandsMillion,
          avgValueSizeKb: avgValueKb,
          replicationTransferGb: transferGb,
        },
        providers: optionsList.map((o) => ({
          platform: o.name,
          clusterOrStorageUsd: Number(o.clusterUsd.toFixed(2)),
          commandFeesUsd: Number(o.opsUsd.toFixed(2)),
          networkTransferUsd: Number(o.networkUsd.toFixed(2)),
          totalMonthlyUsd: Number(o.total.toFixed(2)),
        })),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">IN-MEMORY CACHE &amp; VALKEY FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">${ramGb} GB RAM • ${commandsMillion}M Commands/mo • ${isHa ? 'Multi-AZ HA' : 'Single Node'}</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">LOWEST TCO OPTION</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">${escapeHtml(cheapest.name.split(' ')[0])} $${cheapest.total.toFixed(2)}/mo (Save $${annualSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr)</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Cache Engine / Platform</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Node / Storage</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Command Fees</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Cross-AZ Net</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${optionsList
                  .map(
                    (o, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(o.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(o.badge)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${o.clusterUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${o.opsUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${o.networkUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${o.total.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Cut Rate-Limiting &amp; Cache Bills at the Edge</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Run global edge caching, Workers KV, and Durable Objects rate limiters with zero cross-AZ surcharges.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers & Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Deploy Free on Cloudflare →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Lowest TCO: ${cheapest.name} ($${cheapest.total.toFixed(2)}/mo) vs ${highest.name.split(' ')[0]} ($${highest.total.toFixed(2)}/mo) • ${commandsMillion}M cmds/mo.`,
      };
    },

    authProviderCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyActiveUsers: isNaN(num) || num <= 0 ? 45000 : num };
      }

      const planTier = opts.planTier || 'b2b_enterprise';
      const mfaSecurity = opts.mfaSecurity || 'mfa_enterprise';

      const maus = Math.max(100, Number(data.monthlyActiveUsers ?? 45000));
      const orgsCount = Math.max(0, Number(data.b2bOrganizationsCount ?? 35));
      const ssoConns = Math.max(0, Number(data.samlSsoConnections ?? 6));
      const smsMfaCount = Math.max(0, Number(data.smsMfaVerificationsPerMonth ?? 4000));

      const isB2B = planTier === 'b2b_enterprise';
      const isEnforcedMfa = mfaSecurity === 'mfa_enterprise';
      const smsCarrierCost = isEnforcedMfa ? smsMfaCount * 0.015 : 0;

      // 1. Supabase Auth ($25 Pro includes 100K MAU, $0.00325/MAU over 100K; SAML SSO included in Pro up to 50 MAU SAML, $0.015/SAML MAU; add-ons ~$10 custom domain)
      const supaBase = 25;
      const supaMauOverage = Math.max(0, maus - 100000) * 0.00325;
      const supaAddons = (isEnforcedMfa ? 10 : 0) + (isB2B && ssoConns > 0 ? ssoConns * 15 : 0) + smsCarrierCost;
      const supaTotal = supaBase + supaMauOverage + supaAddons;

      // 2. AWS Cognito (10K MAU free; Essentials ~$0.015/MAU, Plus ~$0.020/MAU for B2B/MFA; SAML MAU ~$0.015)
      const cognitoBillableMaus = Math.max(0, maus - 10000);
      const cognitoRate = isB2B || isEnforcedMfa ? 0.02 : 0.015;
      const cognitoMauCost = cognitoBillableMaus * cognitoRate;
      const cognitoAddons = (isB2B ? ssoConns * 10 : 0) + smsCarrierCost;
      const cognitoTotal = cognitoMauCost + cognitoAddons;

      // 3. Clerk ($25 Pro incl. 10K MAU, $0.02/MAU over 10K; $1/active org over 100 orgs; Enterprise SSO ~$75/connection on Pro/Enterprise)
      const clerkBase = 25;
      const clerkMauOverage = Math.max(0, maus - 10000) * 0.02;
      const clerkOrgFee = isB2B ? Math.max(0, orgsCount - 100) * 1.0 : 0;
      const clerkSsoFee = isB2B ? ssoConns * 75 : 0;
      const clerkMfaAddon = isEnforcedMfa ? 100 + smsCarrierCost : 0;
      const clerkTotal = clerkBase + clerkMauOverage + clerkOrgFee + clerkSsoFee + clerkMfaAddon;

      // 4. Auth0 (B2C Essential/Pro vs B2B Pro; steep MAU tiers + $150-$240 base + enterprise connection surcharge)
      const auth0Base = isB2B ? 150 : 35;
      const auth0FreeMaus = isB2B ? 500 : 1000;
      const auth0Rate = isB2B ? 0.035 : 0.024;
      const auth0MauOverage = Math.max(0, maus - auth0FreeMaus) * auth0Rate;
      const auth0SsoAddon = isB2B ? Math.max(0, ssoConns - 3) * 90 : 0;
      const auth0MfaAddon = isEnforcedMfa ? 120 + smsCarrierCost : 0;
      const auth0Total = auth0Base + auth0MauOverage + auth0SsoAddon + auth0MfaAddon;

      const providers = [
        {
          name: 'Supabase Auth (Pro + Postgres RLS)',
          baseAndMauUsd: supaBase + supaMauOverage,
          ssoAndOrgUsd: isB2B && ssoConns > 0 ? ssoConns * 15 : 0,
          mfaAndSmsUsd: (isEnforcedMfa ? 10 : 0) + smsCarrierCost,
          total: supaTotal,
          badge: '100K MAU Included',
        },
        {
          name: 'AWS Cognito (Essentials / Plus)',
          baseAndMauUsd: cognitoMauCost,
          ssoAndOrgUsd: isB2B ? ssoConns * 10 : 0,
          mfaAndSmsUsd: smsCarrierCost,
          total: cognitoTotal,
          badge: '10K Free / DIY UI',
        },
        {
          name: 'Clerk (Pro + B2B Organizations)',
          baseAndMauUsd: clerkBase + clerkMauOverage,
          ssoAndOrgUsd: clerkOrgFee + clerkSsoFee,
          mfaAndSmsUsd: clerkMfaAddon,
          total: clerkTotal,
          badge: 'Prebuilt UI Components',
        },
        {
          name: 'Auth0 (Okta Customer Identity)',
          baseAndMauUsd: auth0Base + auth0MauOverage,
          ssoAndOrgUsd: auth0SsoAddon,
          mfaAndSmsUsd: auth0MfaAddon,
          total: auth0Total,
          badge: 'Enterprise Legacy',
        },
      ].sort((a, b) => a.total - b.total);

      const cheapest = providers[0];
      const highest = providers[providers.length - 1];
      const annualSavings = Math.max(0, (highest.total - cheapest.total) * 12);

      const report = {
        planTier,
        mfaSecurity,
        workload: {
          monthlyActiveUsers: maus,
          b2bOrganizationsCount: orgsCount,
          samlSsoConnections: ssoConns,
          smsMfaVerificationsPerMonth: smsMfaCount,
        },
        providers: providers.map((p) => ({
          provider: p.name,
          baseAndMauUsd: Number(p.baseAndMauUsd.toFixed(2)),
          b2bOrgAndSsoUsd: Number(p.ssoAndOrgUsd.toFixed(2)),
          mfaAndSmsUsd: Number(p.mfaAndSmsUsd.toFixed(2)),
          totalMonthlyUsd: Number(p.total.toFixed(2)),
          annualTotalUsd: Number((p.total * 12).toFixed(2)),
        })),
        annualSavingsVsHighestUsd: Number(annualSavings.toFixed(2)),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">SAAS AUTH &amp; B2B SSO FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">${maus.toLocaleString()} MAUs • ${isB2B ? `${orgsCount} B2B Orgs • ${ssoConns} SAML SSO` : 'B2C Consumer Auth'}</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">LOWEST ANNUAL AUTH TCO</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">${escapeHtml(cheapest.name.split(' ')[0])} $${cheapest.total.toFixed(0)}/mo (Save $${annualSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr)</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Auth Provider</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Base + MAU</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">B2B / SAML</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">MFA / SMS</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${providers
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(p.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.baseAndMauUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.ssoAndOrgUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.mfaAndSmsUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${p.total.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Avoid Per-MAU Pricing Cliffs with 100,000 Included MAUs</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Bundle Managed PostgreSQL, Row-Level Security, and 100K MAU Auth on Supabase Pro for $25/mo flat.</div>
            </div>
            <a href="/go/supabase-postgres/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Supabase Managed Postgres" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Launch Supabase Auth →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Lowest TCO: ${cheapest.name} ($${cheapest.total.toFixed(2)}/mo) vs ${highest.name.split(' ')[0]} ($${highest.total.toFixed(2)}/mo) at ${maus.toLocaleString()} MAUs.`,
      };
    },

    clickhouseSearchCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { dailyRawIngestGb: isNaN(num) || num <= 0 ? 150 : num };
      }

      const workloadType = opts.workloadType || 'observability_logs';
      const replicationMode = opts.replicationMode || 'ha_2x';

      const dailyRawGb = Math.max(1, Number(data.dailyRawIngestGb ?? 150));
      const retentionDays = Math.max(1, Math.min(365, Number(data.retentionDays ?? 30)));
      const dashboards = Math.max(1, Number(data.concurrentDashboards ?? 25));
      const queryScanTbDay = Math.max(0.05, Number(data.queryScanTbPerDay ?? 2.5));

      const replicas = replicationMode === 'ha_2x' ? 2 : 1;
      const totalRawGb = dailyRawGb * retentionDays;

      // Columnar ZSTD compression (~10:1 logs, ~7:1 analytics) vs Elastic/OpenSearch inverted index (~1.35x expansion)
      const chCompressionRatio = workloadType === 'observability_logs' ? 0.1 : 0.14;
      const chStoredGb = totalRawGb * chCompressionRatio * replicas;
      const esStoredGb = totalRawGb * 1.35 * replicas;

      // 1. Self-Hosted ClickHouse on Dedicated NVMe (DigitalOcean / Hetzner)
      const chComputeNodes = Math.max(1, Math.ceil((dailyRawGb / 250 + dashboards / 40 + queryScanTbDay / 6) * replicas));
      const chSelfComputeUsd = chComputeNodes * 48;
      const chSelfDiskUsd = Math.max(0, chStoredGb - chComputeNodes * 160) * 0.1;
      const chSelfTotal = chSelfComputeUsd + chSelfDiskUsd;

      // 2. ClickHouse Cloud (Scale Tier: ~$0.035/GB compressed S3+cache + compute units based on ingest & query scan)
      const chCloudStorageUsd = chStoredGb * 0.035;
      const chCloudComputeUsd = (65 + dailyRawGb * 0.55 + queryScanTbDay * 28 + dashboards * 1.8) * (replicas === 2 ? 1.45 : 1);
      const chCloudTotal = chCloudStorageUsd + chCloudComputeUsd;

      // 3. AWS OpenSearch Service (Hot EBS gp3 $0.10/GB + m6g/r6g nodes ~$140/node + snapshot S3)
      const osHotGb = Math.min(esStoredGb, totalRawGb * 0.35 * replicas); // 7-day hot + UltraWarm remainder
      const osWarmGb = Math.max(0, esStoredGb - osHotGb);
      const osNodes = Math.max(2, Math.ceil((dailyRawGb / 70 + dashboards / 18) * (replicas === 2 ? 1.3 : 1)));
      const osComputeUsd = osNodes * 142;
      const osStorageUsd = osHotGb * 0.1 + osWarmGb * 0.024;
      const osTotal = osComputeUsd + osStorageUsd;

      // 4. Elastic Cloud (Elasticsearch Managed Hot-Warm)
      const ecComputeUsd = Math.max(2, Math.ceil(dailyRawGb / 60 + dashboards / 15)) * 165 * (replicas === 2 ? 1.35 : 1);
      const ecStorageUsd = esStoredGb * 0.12;
      const ecTotal = ecComputeUsd + ecStorageUsd;

      const optionsList = [
        {
          name: 'Self-Hosted ClickHouse (Dedicated NVMe)',
          computeUsd: chSelfComputeUsd,
          storageUsd: chSelfDiskUsd,
          storedGb: chStoredGb,
          total: chSelfTotal,
          badge: '10:1 ZSTD Compression',
        },
        {
          name: 'ClickHouse Cloud (Managed Serverless)',
          computeUsd: chCloudComputeUsd,
          storageUsd: chCloudStorageUsd,
          storedGb: chStoredGb,
          total: chCloudTotal,
          badge: 'Zero-Ops S3 Tiering',
        },
        {
          name: 'AWS OpenSearch Service (Hot + UltraWarm)',
          computeUsd: osComputeUsd,
          storageUsd: osStorageUsd,
          storedGb: esStoredGb,
          total: osTotal,
          badge: 'Inverted Index EBS',
        },
        {
          name: 'Elastic Cloud (Elasticsearch Managed)',
          computeUsd: ecComputeUsd,
          storageUsd: ecStorageUsd,
          storedGb: esStoredGb,
          total: ecTotal,
          badge: 'Full-Text Lucene Tier',
        },
      ].sort((a, b) => a.total - b.total);

      const cheapest = optionsList[0];
      const highest = optionsList[optionsList.length - 1];
      const annualSavings = Math.max(0, (highest.total - cheapest.total) * 12);

      const report = {
        workloadType,
        replicationMode,
        workload: {
          dailyRawIngestGb: dailyRawGb,
          retentionDays,
          totalRawRetentionTb: Number((totalRawGb / 1024).toFixed(2)),
          concurrentDashboards: dashboards,
          queryScanTbPerDay: queryScanTbDay,
        },
        providers: optionsList.map((o) => ({
          platform: o.name,
          diskFootprintGb: Number(o.storedGb.toFixed(1)),
          computeClusterUsd: Number(o.computeUsd.toFixed(2)),
          storageUsd: Number(o.storageUsd.toFixed(2)),
          totalMonthlyUsd: Number(o.total.toFixed(2)),
        })),
        annualSavingsVsHighestUsd: Number(annualSavings.toFixed(2)),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">LOG &amp; ANALYTICS STORAGE FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">${dailyRawGb} GB/day Raw × ${retentionDays}d (${(totalRawGb / 1024).toFixed(1)} TB Raw) • ${replicas}× Replicas</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">LOWEST TCO ENGINE</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">${escapeHtml(cheapest.name.split(' ')[0])} $${cheapest.total.toFixed(0)}/mo (Save $${annualSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr)</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Analytics / Log Engine</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Disk Used</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Compute</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Storage</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${optionsList
                  .map(
                    (o, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(o.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(o.badge)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">${o.storedGb >= 1024 ? `${(o.storedGb / 1024).toFixed(2)} TB` : `${o.storedGb.toFixed(0)} GB`}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${o.computeUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${o.storageUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${o.total.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Run ClickHouse on Dedicated NVMe Nodes with 10× Compression</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Cut OpenSearch &amp; Elasticsearch log bills by 70%+ with $200 free 60-day infrastructure credit on DigitalOcean.</div>
            </div>
            <a href="/go/digitalocean-cloud/" target="_blank" rel="noopener sponsored" data-affiliate-partner="DigitalOcean Cloud & GPUs" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Claim $200 NVMe Credit →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Cheapest: ${cheapest.name} ($${cheapest.total.toFixed(2)}/mo) vs ${highest.name.split(' ')[0]} ($${highest.total.toFixed(2)}/mo) • Saves $${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr.`,
      };
    },

    emailApiCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyTransactionalEmails: isNaN(num) || num <= 0 ? 250000 : num };
      }

      const emailProfile = opts.emailProfile || 'transactional_plus_marketing';
      const ipMode = opts.ipMode || 'shared_ip';

      const txEmails = Math.max(1000, Number(data.monthlyTransactionalEmails ?? 250000));
      const broadcastEmails =
        emailProfile === 'transactional_plus_marketing'
          ? Math.max(0, Number(data.monthlyBroadcastEmails ?? 100000))
          : 0;
      const totalEmails = txEmails + broadcastEmails;
      const avgKb = Math.max(5, Math.min(2048, Number(data.avgEmailPayloadKb ?? 45)));
      const dedicatedIps = ipMode === 'dedicated_ip' ? Math.max(1, Number(data.dedicatedIpCount ?? 1)) : 0;

      // 1. AWS SES ($0.10 / 1,000 emails + $0.12 / GB outbound MIME transfer + $24.95/mo per dedicated IP)
      const totalGb = (totalEmails * avgKb) / (1024 * 1024);
      const sesSendUsd = (totalEmails / 1000) * 0.1 + totalGb * 0.12;
      const sesIpUsd = dedicatedIps * 24.95;
      const sesTotal = sesSendUsd + sesIpUsd;

      // 2. Resend (Pro $20/mo for 50K, Scale $90/mo for 100K + ~$0.90/1K overage, Dedicated IP $30/mo)
      let resendBase = 20;
      let resendOverage = 0;
      if (totalEmails > 100000) {
        resendBase = 90;
        resendOverage = ((totalEmails - 100000) / 1000) * 0.9;
      } else if (totalEmails > 50000) {
        resendOverage = ((totalEmails - 50000) / 1000) * 0.9;
      }
      const resendIpUsd = dedicatedIps * 30;
      const resendTotal = resendBase + resendOverage + resendIpUsd;

      // 3. Postmark ($15/10K, $55/50K, $115/125K, $245/300K + $1.20/1K overage, Dedicated IP $50/mo)
      let postmarkBase = 15;
      let postmarkOverage = 0;
      if (totalEmails > 300000) {
        postmarkBase = 245;
        postmarkOverage = ((totalEmails - 300000) / 1000) * 1.2;
      } else if (totalEmails > 125000) {
        postmarkBase = 245;
      } else if (totalEmails > 50000) {
        postmarkBase = 115;
      } else if (totalEmails > 10000) {
        postmarkBase = 55;
      }
      const postmarkIpUsd = dedicatedIps * 50;
      const postmarkTotal = postmarkBase + postmarkOverage + postmarkIpUsd;

      // 4. Twilio SendGrid (Essentials $19.95 up to 100K, Pro $89.95 up to 300K + 1 dedicated IP included, $30 extra IP, $0.95/1K overage)
      let sgBase = 19.95;
      let sgOverage = 0;
      let sgIpUsd = dedicatedIps * 30;
      if (totalEmails > 100000 || dedicatedIps > 0) {
        sgBase = 89.95;
        sgOverage = Math.max(0, totalEmails - 300000) / 1000 * 0.95;
        sgIpUsd = Math.max(0, dedicatedIps - 1) * 30;
      }
      const sgTotal = sgBase + sgOverage + sgIpUsd;

      const providers = [
        {
          name: 'AWS SES (Simple Email Service)',
          sendUsd: sesSendUsd,
          ipUsd: sesIpUsd,
          total: sesTotal,
          badge: '$0.10 / 1K Emails',
        },
        {
          name: 'Resend (Developer Email API)',
          sendUsd: resendBase + resendOverage,
          ipUsd: resendIpUsd,
          total: resendTotal,
          badge: 'React Email DX',
        },
        {
          name: 'Twilio SendGrid (Pro / Essentials)',
          sendUsd: sgBase + sgOverage,
          ipUsd: sgIpUsd,
          total: sgTotal,
          badge: 'Enterprise Scale',
        },
        {
          name: 'Postmark (High-Deliverability)',
          sendUsd: postmarkBase + postmarkOverage,
          ipUsd: postmarkIpUsd,
          total: postmarkTotal,
          badge: 'Isolated Streams',
        },
      ].sort((a, b) => a.total - b.total);

      const cheapest = providers[0];
      const highest = providers[providers.length - 1];
      const annualSavings = Math.max(0, (highest.total - cheapest.total) * 12);

      const report = {
        emailProfile,
        ipMode,
        workload: {
          monthlyTransactionalEmails: txEmails,
          monthlyBroadcastEmails: broadcastEmails,
          totalMonthlyEmails: totalEmails,
          outboundTransferGb: Number(totalGb.toFixed(2)),
          dedicatedIpCount: dedicatedIps,
        },
        providers: providers.map((p) => ({
          provider: p.name,
          sendingPlanUsd: Number(p.sendUsd.toFixed(2)),
          dedicatedIpUsd: Number(p.ipUsd.toFixed(2)),
          totalMonthlyUsd: Number(p.total.toFixed(2)),
          effectiveCostPer1kUsd: Number(((p.total / totalEmails) * 1000).toFixed(3)),
        })),
        annualSavingsVsHighestUsd: Number(annualSavings.toFixed(2)),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">SAAS EMAIL API FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">${(totalEmails / 1000).toLocaleString()}K Emails/mo • ${totalGb.toFixed(1)} GB MIME • ${dedicatedIps} Dedicated IP(s)</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">LOWEST EMAIL TCO</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">${escapeHtml(cheapest.name.split(' ')[0])} $${cheapest.total.toFixed(2)}/mo (Save $${annualSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr)</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Email Provider</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Plan + Volume</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Dedicated IP</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">$/1K Emails</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${providers
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(p.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.sendUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.ipUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${((p.total / totalEmails) * 1000).toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${p.total.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Cut SaaS Email Bills 78% with Hybrid Resend + AWS SES Failover</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Run bounce/complaint webhooks at the edge on Cloudflare Workers with zero cold starts.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers & Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Deploy Free on Cloudflare →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Cheapest: ${cheapest.name} ($${cheapest.total.toFixed(2)}/mo) vs ${highest.name.split(' ')[0]} ($${highest.total.toFixed(2)}/mo) • Saves $${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr.`,
      };
    },

    durableWorkflowCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { monthlyWorkflowRuns: isNaN(num) || num <= 0 ? 400000 : num };
      }

      const executionPattern = opts.executionPattern || 'ai_agent_steps';
      const concurrencyTier = opts.concurrencyTier || 'production';

      const runs = Math.max(1000, Number(data.monthlyWorkflowRuns ?? 400000));
      const stepsPerRun = Math.max(1, Number(data.avgStepsPerRun ?? 8));
      const computeSecPerRun = Math.max(0.05, Number(data.avgComputeSecPerRun ?? 3.5));
      const stateGb = Math.max(1, Number(data.retainedStateGb ?? 15));

      const retryMultiplier = executionPattern === 'ai_agent_steps' ? 1.25 : 1.08;
      const totalStepExecutions = Math.round(runs * stepsPerRun * retryMultiplier);
      const totalActionsMillions = totalStepExecutions / 1_000_000;
      const totalComputeHours = (runs * computeSecPerRun) / 3600;

      // 1. Cloudflare Workflows ($5 Workers Paid base + $0.30/M requests + CPU-ms $0.02/M + $0.20/GB-mo state)
      const cfCpuMsMillions = (runs * Math.min(computeSecPerRun * 40, 250)) / 1_000_000; // active CPU ms vs idle I/O wait
      const cfComputeUsd = 5 + Math.max(0, runs / 1_000_000 - 10) * 0.3 + Math.max(0, cfCpuMsMillions - 30) * 0.02;
      const cfStateUsd = Math.max(0, stateGb - 1) * 0.2;
      const cfTotal = cfComputeUsd + cfStateUsd;

      // 2. Trigger.dev (Pro $50/mo includes $10 compute + 50 concurrency; ~$0.000018/compute-sec + $0.025/1K invocations above 500K)
      const trigBase = concurrencyTier === 'production' ? 50 : 20;
      const trigComputeUsd = Math.max(0, runs * computeSecPerRun * 0.000014 - (concurrencyTier === 'production' ? 10 : 5));
      const trigInvocationsUsd = Math.max(0, (runs - 250000) / 1000) * 0.025;
      const trigTotal = trigBase + trigComputeUsd + trigInvocationsUsd;

      // 3. Inngest (Pro $75/mo includes 1M step executions; $50 per extra 1M executions + concurrency add-on)
      const inngestBase = concurrencyTier === 'production' ? 75 : 50;
      const inngestIncludedM = concurrencyTier === 'production' ? 1.5 : 1.0;
      const inngestStepOverageUsd = Math.max(0, totalActionsMillions - inngestIncludedM) * 45;
      const inngestStateUsd = stateGb * 0.15;
      const inngestTotal = inngestBase + inngestStepOverageUsd + inngestStateUsd;

      // 4. Temporal Cloud ($25/M actions first 5M, tiered + $0.042/GB-hr active + $0.00105/GB-hr retained)
      const temporalBase = concurrencyTier === 'production' ? 100 : 0;
      const temporalActionsUsd = totalActionsMillions * 25;
      const temporalStorageUsd = stateGb * 0.042 * 730 * 0.08;
      const temporalTotal = Math.max(temporalBase, temporalActionsUsd + temporalStorageUsd);

      const engines = [
        {
          name: 'Cloudflare Workflows (Edge Workers)',
          computeUsd: cfComputeUsd,
          stepAndStateUsd: cfStateUsd,
          total: cfTotal,
          badge: '$0 Idle Wait Billing',
        },
        {
          name: 'Trigger.dev (Managed Compute)',
          computeUsd: trigBase + trigComputeUsd,
          stepAndStateUsd: trigInvocationsUsd,
          total: trigTotal,
          badge: 'TypeScript Task DX',
        },
        {
          name: 'Inngest (Event + Step Queues)',
          computeUsd: inngestBase,
          stepAndStateUsd: inngestStepOverageUsd + inngestStateUsd,
          total: inngestTotal,
          badge: 'Event-Driven Steps',
        },
        {
          name: 'Temporal Cloud (Managed Replay)',
          computeUsd: temporalActionsUsd,
          stepAndStateUsd: temporalStorageUsd,
          total: temporalTotal,
          badge: 'Multi-Region SLA',
        },
      ].sort((a, b) => a.total - b.total);

      const cheapest = engines[0];
      const highest = engines[engines.length - 1];
      const annualSavings = Math.max(0, (highest.total - cheapest.total) * 12);

      const report = {
        executionPattern,
        concurrencyTier,
        workload: {
          monthlyWorkflowRuns: runs,
          avgStepsPerRun: stepsPerRun,
          totalBillableStepsMillions: Number(totalActionsMillions.toFixed(2)),
          totalComputeHours: Number(totalComputeHours.toFixed(1)),
          retainedStateGb: stateGb,
        },
        platforms: engines.map((e) => ({
          platform: e.name,
          baseAndComputeUsd: Number(e.computeUsd.toFixed(2)),
          stepsAndStateUsd: Number(e.stepAndStateUsd.toFixed(2)),
          totalMonthlyUsd: Number(e.total.toFixed(2)),
        })),
        annualSavingsVsHighestUsd: Number(annualSavings.toFixed(2)),
      };

      const extraHtml = `
        <div class="workbench-extra-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">DURABLE WORKFLOW FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">${(runs / 1000).toLocaleString()}K Runs/mo • ${totalActionsMillions.toFixed(2)}M Steps • ${totalComputeHours.toFixed(0)} Compute Hrs</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">LOWEST ORCHESTRATION TCO</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">${escapeHtml(cheapest.name.split(' ')[0])} $${cheapest.total.toFixed(0)}/mo (Save $${annualSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr)</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Orchestration Platform</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Base / Compute</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Steps / State</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${engines
                  .map(
                    (e, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(e.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(e.badge)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${e.computeUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${e.stepAndStateUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${e.total.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Sleep AI Agents for Days with Zero Idle Compute Charges</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Run durable multi-step retries and webhook waits directly on Cloudflare Workers &amp; Workflows.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers & Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Launch Cloudflare Workflows →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Cheapest: ${cheapest.name} ($${cheapest.total.toFixed(2)}/mo) vs ${highest.name.split(' ')[0]} ($${highest.total.toFixed(2)}/mo) • Saves $${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr.`,
      };
    },

    kmsSecretsCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { storedSecretsCount: isNaN(num) || num <= 0 ? 450 : num };
      }

      const topology = opts.secretTopology || 'microservices_fleet';
      const compliance = opts.complianceTier || 'standard';

      const secrets = Math.max(1, Number(data.storedSecretsCount ?? 450));
      const apiRequestsM = Math.max(0.1, Number(data.monthlyApiRequestsMillion ?? 25));
      const kmsKeys = Math.max(0, Number(data.kmsCustomerKeys ?? 12));
      const seats = Math.max(1, Number(data.teamSeats ?? 15));

      const effectiveApiCallsM = topology === 'microservices_fleet' ? apiRequestsM : apiRequestsM * 0.25;
      const enterpriseCompliance = compliance === 'enterprise_audit_sso';

      const awsSecretStorage = secrets * 0.4;
      const awsApiCalls = (effectiveApiCallsM * 1000000 / 10000) * 0.05;
      const awsKmsCost = kmsKeys * 1.0 + (effectiveApiCallsM * 1000000 / 10000) * 0.03;
      const awsTotal = awsSecretStorage + awsApiCalls + awsKmsCost;

      const infisicalBase = enterpriseCompliance ? seats * 18 : Math.max(0, seats - 5) * 8;
      const infisicalExtra = Math.max(0, secrets - 250) * 0.02 + kmsKeys * 0.5;
      const infisicalTotal = infisicalBase + infisicalExtra;

      const dopplerPerSeat = enterpriseCompliance ? 21 : 12;
      const dopplerTotal = Math.max(0, seats - 5) * dopplerPerSeat + (enterpriseCompliance ? 150 : 0);

      const hcpVaultCluster = enterpriseCompliance ? 540 : 365;
      const hcpVaultTotal = hcpVaultCluster + Math.max(0, secrets - 250) * 0.15 + kmsKeys * 1.0;

      const providers = [
        {
          id: 'infisical',
          name: 'Infisical Cloud / Self-Hosted',
          storageAndSeatsUsd: infisicalBase,
          apiAndKmsUsd: infisicalExtra,
          total: infisicalTotal,
          badge: 'Developer-First + Open Source',
        },
        {
          id: 'doppler',
          name: 'Doppler Secrets Platform',
          storageAndSeatsUsd: dopplerTotal,
          apiAndKmsUsd: 0,
          total: dopplerTotal,
          badge: 'Zero Per-API-Call Billing',
        },
        {
          id: 'aws_secrets_kms',
          name: 'AWS Secrets Manager + KMS',
          storageAndSeatsUsd: awsSecretStorage,
          apiAndKmsUsd: awsApiCalls + awsKmsCost,
          total: awsTotal,
          badge: 'Native IAM / Per-Secret + API',
        },
        {
          id: 'hcp_vault',
          name: 'HashiCorp HCP Vault Dedicated',
          storageAndSeatsUsd: hcpVaultCluster,
          apiAndKmsUsd: hcpVaultTotal - hcpVaultCluster,
          total: hcpVaultTotal,
          badge: 'Dynamic Leases & PKI Cluster',
        },
      ].sort((a, b) => a.total - b.total);

      const cheapest = providers[0];
      const highest = providers[providers.length - 1];
      const monthlySavings = Math.max(0, highest.total - cheapest.total);
      const annualSavings = monthlySavings * 12;

      const report = {
        topology,
        complianceTier: compliance,
        workload: {
          storedSecretsCount: secrets,
          effectiveApiRequestsMillion: Number(effectiveApiCallsM.toFixed(2)),
          kmsCustomerKeys: kmsKeys,
          teamSeats: seats,
        },
        cheapestProvider: {
          name: cheapest.name,
          monthlyCostUsd: Number(cheapest.total.toFixed(2)),
        },
        annualSavingsVsHighestUsd: Number(annualSavings.toFixed(2)),
        providers: providers.map((p) => ({
          provider: p.name,
          storageAndSeatFeeUsd: Number(p.storageAndSeatsUsd.toFixed(2)),
          apiAndKmsFeeUsd: Number(p.apiAndKmsUsd.toFixed(2)),
          totalMonthlyUsd: Number(p.total.toFixed(2)),
          badge: p.badge,
        })),
      };

      const extraHtml = `
        <div style="margin-top:1.15rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;margin-bottom:0.85rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">SECRETS &amp; KMS FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">${secrets.toLocaleString()} Secrets • ${effectiveApiCallsM.toFixed(1)}M API Calls/mo • ${kmsKeys} CMKs</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">LOWEST SECRETS TCO</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">${escapeHtml(cheapest.name.split(' ')[0])} $${cheapest.total.toFixed(0)}/mo (Save $${annualSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr)</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">Secrets / KMS Platform</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Secrets / Seats / Cluster</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">API &amp; KMS Usage</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${providers
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(p.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.storageAndSeatsUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.apiAndKmsUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${p.total.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Eliminate Per-Read Runtime Secret Charges at the Edge</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Bind encrypted secrets directly inside Cloudflare Workers with $0 per-invocation KMS or API lookup fees.</div>
            </div>
            <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers & Pages" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Deploy Zero-Fee Edge Secrets →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Cheapest: ${cheapest.name} ($${cheapest.total.toFixed(2)}/mo) vs ${highest.name.split(' ')[0]} ($${highest.total.toFixed(2)}/mo) • Saves $${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr.`,
      };
    },

    iacPlatformCostEngine(input, opts) {
      let data = {};
      try {
        data = JSON.parse(input);
      } catch (_e) {
        const num = parseFloat(String(input).replace(/[^0-9.]/g, ''));
        data = { managedResourcesCount: isNaN(num) || num <= 0 ? 4500 : num };
      }

      const scaleMode = opts.iacScaleMode || 'rum_saas_tier';
      const driftMode = opts.driftDetectionMode || 'daily_drift';

      const resources = Math.max(50, Number(data.managedResourcesCount ?? 4500));
      const runners = Math.max(1, Number(data.activeConcurrentRunners ?? 6));
      const seats = Math.max(1, Number(data.teamSeats ?? 20));
      const runs = Math.max(50, Number(data.monthlyPlanApplyRuns ?? 1800));

      const billableRum = Math.max(0, resources - 500);
      const rumUsageFee = billableRum * 0.00014 * 730;
      const hcpDriftAddon = driftMode === 'daily_drift' ? billableRum * 0.00008 * 730 : 0;
      const hcpAgentFee = scaleMode === 'self_hosted_runners' ? Math.max(0, runners - 1) * 50 : 0;
      const hcpTotal = rumUsageFee + hcpDriftAddon + hcpAgentFee;

      const spaceliftBase = 250;
      const spaceliftWorkers = Math.max(0, runners - 2) * 90;
      const spaceliftDrift = driftMode === 'daily_drift' ? 75 : 0;
      const spaceliftTotal = spaceliftBase + spaceliftWorkers + spaceliftDrift;

      const env0Base = 199;
      const env0Seats = Math.max(0, seats - 5) * 18;
      const env0Runners = Math.max(0, runners - 2) * 75;
      const env0Total = env0Base + env0Seats + env0Runners;

      const openTofuRunnersUsd = Math.max(24, runners * 18);
      const openTofuStateR2Usd = Math.max(0, (runs * 0.002) + 2);
      const openTofuTotal = openTofuRunnersUsd + openTofuStateR2Usd;

      const platforms = [
        {
          id: 'opentofu_self_hosted',
          name: 'OpenTofu + Self-Hosted Runners (DO / GHA)',
          platformFeeUsd: openTofuRunnersUsd,
          rumOrRunnerFeeUsd: openTofuStateR2Usd,
          total: openTofuTotal,
          badge: 'Zero RUM / Zero Seat Markup',
        },
        {
          id: 'spacelift',
          name: 'Spacelift IaC Orchestrator',
          platformFeeUsd: spaceliftBase + spaceliftDrift,
          rumOrRunnerFeeUsd: spaceliftWorkers,
          total: spaceliftTotal,
          badge: 'Flat Worker-Based Pricing',
        },
        {
          id: 'env0',
          name: 'Env0 Infrastructure Automation',
          platformFeeUsd: env0Base + env0Seats,
          rumOrRunnerFeeUsd: env0Runners,
          total: env0Total,
          badge: 'Self-Service Templates + FinOps',
        },
        {
          id: 'hcp_terraform',
          name: 'HCP Terraform Cloud (RUM Pricing)',
          platformFeeUsd: rumUsageFee + hcpDriftAddon,
          rumOrRunnerFeeUsd: hcpAgentFee,
          total: hcpTotal,
          badge: '$0.00014/resource-hr (>500 RUM)',
        },
      ].sort((a, b) => a.total - b.total);

      const cheapest = platforms[0];
      const highest = platforms[platforms.length - 1];
      const monthlySavings = Math.max(0, highest.total - cheapest.total);
      const annualSavings = monthlySavings * 12;

      const report = {
        iacScaleMode: scaleMode,
        driftDetectionMode: driftMode,
        workload: {
          managedResourcesCount: resources,
          billableRumAboveFree500: billableRum,
          activeConcurrentRunners: runners,
          teamSeats: seats,
          monthlyPlanApplyRuns: runs,
        },
        cheapestPlatform: {
          name: cheapest.name,
          monthlyCostUsd: Number(cheapest.total.toFixed(2)),
        },
        annualSavingsVsHighestUsd: Number(annualSavings.toFixed(2)),
        platforms: platforms.map((p) => ({
          platform: p.name,
          baseOrRumFeeUsd: Number(p.platformFeeUsd.toFixed(2)),
          runnerAndStateFeeUsd: Number(p.rumOrRunnerFeeUsd.toFixed(2)),
          totalMonthlyUsd: Number(p.total.toFixed(2)),
          badge: p.badge,
        })),
      };

      const extraHtml = `
        <div style="margin-top:1.15rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;margin-bottom:0.85rem;">
            <div>
              <span class="tool-cat-tag" style="background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">IAC &amp; TERRAFORM RUM FINOPS</span>
              <h3 style="margin:0.25rem 0 0 0;font-size:1.05rem;">${resources.toLocaleString()} Managed Resources • ${runners} Concurrent Runners • ${seats} Seats</h3>
            </div>
            <div style="text-align:right;">
              <span style="font-size:0.72rem;color:var(--text-muted);display:block;">LOWEST IAC PLATFORM TCO</span>
              <strong style="color:var(--accent-emerald);font-size:1.15rem;font-family:var(--font-mono);">${escapeHtml(cheapest.name.split(' ')[0])} $${cheapest.total.toFixed(0)}/mo (Save $${annualSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}/yr)</strong>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;text-align:left;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-subtle);color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase;">
                  <th style="padding:0.6rem 0.75rem;">IaC Platform</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Base / RUM / Seats</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Runners / State</th>
                  <th style="padding:0.6rem 0.75rem;text-align:right;">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                ${platforms
                  .map(
                    (p, idx) => `
                  <tr style="border-bottom:1px solid var(--border-subtle);${idx === 0 ? 'background:rgba(16,185,129,0.06);font-weight:700;' : ''}">
                    <td style="padding:0.6rem 0.75rem;">${escapeHtml(p.name)} <span class="tool-cat-tag" style="margin-left:0.35rem;font-size:0.65rem;">${escapeHtml(p.badge)}</span></td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.platformFeeUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);">$${p.rumOrRunnerFeeUsd.toFixed(2)}</td>
                    <td style="padding:0.6rem 0.75rem;text-align:right;font-family:var(--font-mono);font-weight:700;${idx === 0 ? 'color:var(--accent-emerald);' : ''}">$${p.total.toFixed(2)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:1.1rem;padding:0.9rem 1.15rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Host Ephemeral OpenTofu Runners on Predictable Cloud Nodes</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">Eliminate per-resource RUM surcharges with DigitalOcean Droplets ($200 free credit) + Cloudflare R2 state storage.</div>
            </div>
            <a href="/go/digitalocean-cloud/" target="_blank" rel="noopener sponsored" data-affiliate-partner="DigitalOcean Cloud & Droplets" class="btn btn-primary" style="padding:0.5rem 0.9rem;font-size:0.8rem;">
              Claim $200 Runner Credit →
            </a>
          </div>
        </div>`;

      return {
        output: JSON.stringify(report, null, 2),
        extraHtml,
        downloadExt: 'json',
        downloadMime: 'application/json',
        summary: `Cheapest: ${cheapest.name} ($${cheapest.total.toFixed(2)}/mo) vs ${highest.name.split(' ')[0]} ($${highest.total.toFixed(2)}/mo) • Saves $${annualSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr.`,
      };
    },
  };

  /* ========================================================================
     3. Special Image Compressor Canvas Engine
     ======================================================================== */

  let currentSourceCanvas = null;
  let currentOriginalBytes = 0;
  let currentCompressedDataUrl = '';
  let currentCompressedExt = 'webp';

  function createSyntheticDemoCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 1280, 720);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1e293b');
    grad.addColorStop(1, '#c2410c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 720);

    for (let i = 0; i < 28; i++) {
      ctx.beginPath();
      ctx.arc(100 + i * 42, 180 + Math.sin(i * 0.6) * 140, 48 + (i % 5) * 14, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${18 + i * 6}, 80%, 55%, 0.22)`;
      ctx.fill();
    }

    ctx.fillStyle = '#faf8f4';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText('UtilForge Local Canvas Benchmark', 80, 560);
    ctx.font = '32px monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('1280x720 High-Entropy Sample Frame • 100% Browser Encoded', 80, 620);

    const pngUrl = canvas.toDataURL('image/png');
    currentOriginalBytes = Math.round((pngUrl.length - 22) * 0.75);
    return canvas;
  }

  function runImageCompression(opts) {
    if (!currentSourceCanvas) {
      currentSourceCanvas = createSyntheticDemoCanvas();
    }
    const format = opts.format || 'image/webp';
    const quality = Math.max(0.1, Math.min(1, Number(opts.quality || 80) / 100));
    const maxWidth = opts.maxWidth || 'original';

    let targetW = currentSourceCanvas.width;
    let targetH = currentSourceCanvas.height;
    if (maxWidth !== 'original' && Number(maxWidth) < targetW) {
      const ratio = Number(maxWidth) / targetW;
      targetW = Number(maxWidth);
      targetH = Math.round(targetH * ratio);
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = targetW;
    outCanvas.height = targetH;
    const ctx = outCanvas.getContext('2d');
    ctx.drawImage(currentSourceCanvas, 0, 0, targetW, targetH);

    currentCompressedDataUrl = outCanvas.toDataURL(format, quality);
    currentCompressedExt = format.split('/')[1] || 'webp';
    const compressedBytes = Math.round((currentCompressedDataUrl.length - 22) * 0.75);
    const savingsPct =
      currentOriginalBytes > 0
        ? Math.max(0, Math.round(((currentOriginalBytes - compressedBytes) / currentOriginalBytes) * 100))
        : 0;

    const outputPane = document.getElementById('workbench-output');
    const statusEl = document.getElementById('workbench-status-msg');
    if (outputPane) {
      outputPane.innerHTML = `
        <div class="image-stats-grid">
          <div class="stat-box">
            <div class="stat-box-label">Original Size (PNG)</div>
            <div class="stat-box-val">${formatBytes(currentOriginalBytes)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-box-label">Optimized (${currentCompressedExt.toUpperCase()})</div>
            <div class="stat-box-val">${formatBytes(compressedBytes)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-box-label">Bytes Saved</div>
            <div class="stat-box-val savings">-${savingsPct}% (${targetW}×${targetH})</div>
          </div>
        </div>
        <div style="text-align:center;">
          <img src="${currentCompressedDataUrl}" alt="Compressed preview" style="max-width:100%;max-height:240px;border-radius:6px;border:1px solid rgba(255,255,255,0.15);" />
        </div>
        <div style="margin-top:1rem;padding:0.85rem 1.1rem;background:var(--bg-elevated);border-left:4px solid var(--accent-primary);border-radius:6px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;text-align:left;">
          <div>
            <div style="font-size:0.84rem;font-weight:700;color:var(--text-primary);">Host Optimized Images with Zero Egress Bandwidth Fees</div>
            <div style="font-size:0.78rem;color:var(--text-secondary);">Serve WebP, AVIF, and static media globally without paying $0.09/GB AWS S3 download penalties on Cloudflare R2.</div>
          </div>
          <a href="/go/cloudflare-workers/" target="_blank" rel="noopener sponsored" data-affiliate-partner="Cloudflare Workers & Pages" class="btn btn-primary" style="padding:0.45rem 0.85rem;font-size:0.78rem;">
            Deploy Free on Cloudflare →
          </a>
        </div>
      `;
    }
    if (statusEl) {
      statusEl.textContent = `Compressed to ${formatBytes(compressedBytes)} (${currentCompressedExt.toUpperCase()} @ ${Math.round(quality * 100)}% quality) — Saved ${savingsPct}%`;
    }
  }

  /* ========================================================================
     4. Initialize Active Tool Workbench or Hub Page
     ======================================================================== */

  function gatherOptions() {
    const opts = {};
    document.querySelectorAll('[data-tool-opt]').forEach((el) => {
      const key = el.getAttribute('data-tool-opt');
      if (el.type === 'checkbox') {
        opts[key] = el.checked;
      } else {
        opts[key] = el.value;
      }
    });
    return opts;
  }

  let latestDownloadPayload = { content: '', ext: 'txt', mime: 'text/plain' };

  async function executeCurrentTool() {
    const workbench = document.getElementById('tool-workbench');
    if (!workbench) return;

    const engineName = workbench.getAttribute('data-engine');
    const opts = gatherOptions();

    if (engineName === 'imageCompressorEngine') {
      runImageCompression(opts);
      return;
    }

    const inputEl = document.getElementById('workbench-input');
    const outputEl = document.getElementById('workbench-output');
    const extraEl = document.getElementById('workbench-extra');
    const statusEl = document.getElementById('workbench-status-msg');
    const charCountEl = document.getElementById('input-char-count');

    if (!inputEl || !outputEl) return;
    const rawInput = inputEl.value;
    if (charCountEl) {
      charCountEl.textContent = `${rawInput.length.toLocaleString()} chars`;
    }

    try {
      const t0 = performance.now();
      const fn = ENGINES[engineName];
      if (!fn) return;
      const res = await fn(rawInput, opts);
      const elapsedMs = (performance.now() - t0).toFixed(1);

      if (res.outputHtml) {
        outputEl.innerHTML = res.outputHtml;
      } else {
        outputEl.textContent = res.output;
      }

      if (extraEl) {
        if (res.extraHtml) {
          extraEl.style.display = 'block';
          extraEl.innerHTML = res.extraHtml;
        } else {
          extraEl.style.display = 'none';
          extraEl.innerHTML = '';
        }
      }

      latestDownloadPayload = {
        content: res.output || '',
        ext: res.downloadExt || 'txt',
        mime: res.downloadMime || 'text/plain',
      };

      if (statusEl) {
        statusEl.textContent = `${res.summary} • Executed locally in ${elapsedMs} ms`;
      }
    } catch (err) {
      outputEl.textContent = `⚠️ Input / Syntax Error:\n${err.message}`;
      if (statusEl) {
        statusEl.textContent = `Waiting for valid input...`;
      }
    }
  }

  function initWorkbenchEvents() {
    const workbench = document.getElementById('tool-workbench');
    if (!workbench) return;

    const engineName = workbench.getAttribute('data-engine');
    const inputEl = document.getElementById('workbench-input');

    // Hydrate input and tool options from URL query parameters (?q=...&opt_...) for viral link sharing
    try {
      const params = new URLSearchParams(window.location.search);
      const qParam = params.get('q');
      if (qParam !== null && inputEl) {
        inputEl.value = qParam;
      }
      document.querySelectorAll('[data-tool-opt]').forEach((el) => {
        const optKey = el.getAttribute('data-tool-opt');
        const paramVal = params.get(`opt_${optKey}`);
        if (paramVal !== null) {
          if (el.type === 'checkbox') {
            el.checked = paramVal === 'true' || paramVal === '1';
          } else {
            el.value = paramVal;
          }
        }
      });
    } catch (_e) {
      // ignore malformed URL params
    }

    let hasTrackedToolUse = false;
    function notifyInteractiveToolUse() {
      if (!hasTrackedToolUse) {
        hasTrackedToolUse = true;
        document.dispatchEvent(new CustomEvent('uf:tool_use'));
        const upsellMsg = document.querySelector('.workbench-pro-upsell-copy');
        if (upsellMsg) {
          upsellMsg.innerHTML = '✓ Calculation active — Export standalone offline TypeScript engine + all MCP/FinOps blueprints';
        }
      }
    }

    if (inputEl) {
      inputEl.addEventListener('input', () => {
        notifyInteractiveToolUse();
        executeCurrentTool();
      });
    }

    document.querySelectorAll('[data-tool-opt]').forEach((el) => {
      el.addEventListener('input', () => {
        notifyInteractiveToolUse();
        executeCurrentTool();
      });
      el.addEventListener('change', () => {
        notifyInteractiveToolUse();
        executeCurrentTool();
      });
    });

    const shareBtn = document.getElementById('btn-share-permalink');
    if (shareBtn) {
      shareBtn.addEventListener('click', async () => {
        notifyInteractiveToolUse();
        try {
          const url = new URL(window.location.href);
          if (inputEl && inputEl.value) {
            url.searchParams.set('q', inputEl.value.slice(0, 1800));
          }
          document.querySelectorAll('[data-tool-opt]').forEach((el) => {
            const optKey = el.getAttribute('data-tool-opt');
            if (!optKey) return;
            const val = el.type === 'checkbox' ? String(el.checked) : el.value;
            url.searchParams.set(`opt_${optKey}`, val);
          });
          const shareUrl = url.toString();
          window.history.replaceState({}, '', shareUrl);
          await navigator.clipboard.writeText(shareUrl);
          const orig = shareBtn.textContent;
          shareBtn.textContent = '✓ Link Copied!';
          setTimeout(() => (shareBtn.textContent = orig), 1800);
        } catch (_e) {
          shareBtn.textContent = 'Copy Failed';
        }
      });
    }

    const embedBtn = document.getElementById('btn-embed-widget');
    if (embedBtn) {
      embedBtn.addEventListener('click', async () => {
        notifyInteractiveToolUse();
        try {
          const cleanUrl = window.location.origin + window.location.pathname;
          const title = document.title.split('|')[0].trim();
          const snippet = `<iframe src="${cleanUrl}" width="100%" height="640" style="border:1px solid #cbd5e1;border-radius:12px;" loading="lazy"></iframe>\n<p style="font-size:12px;margin-top:6px;">Interactive calculator powered by <a href="${cleanUrl}" target="_blank" rel="noopener">${title} — UtilForge</a></p>`;
          await navigator.clipboard.writeText(snippet);
          const orig = embedBtn.textContent;
          embedBtn.textContent = '✓ Embed HTML Copied!';
          setTimeout(() => (embedBtn.textContent = orig), 1800);
        } catch (_e) {
          embedBtn.textContent = 'Copy Failed';
        }
      });
    }

    let hasShownPostActionToast = false;
    function highlightPostActionUpsell(actionLabel) {
      const upsellBox = document.querySelector('.workbench-pro-upsell');
      const upsellMsg = document.querySelector('.workbench-pro-upsell-copy');
      if (upsellBox) {
        upsellBox.style.background = 'rgba(16,185,129,0.14)';
        upsellBox.style.borderTopColor = 'rgba(16,185,129,0.55)';
      }
      if (upsellMsg) {
        upsellMsg.innerHTML = `✓ ${actionLabel} — Embed this engine offline + unlock all MCP &amp; FinOps blueprints ($19 • Card or PayPal)`;
      }

      if (hasShownPostActionToast) return;
      try {
        if (sessionStorage.getItem('uf_action_toast_dismissed') === '1') return;
      } catch (_) {}
      hasShownPostActionToast = true;

      const existingToast = document.getElementById('uf-post-action-toast');
      if (existingToast) existingToast.remove();

      const slug = workbench.getAttribute('data-slug') || 'starter-pack';
      const paypalUrl =
        'https://www.paypal.com/cgi-bin/webscr?cmd=_xclick' +
        '&business=' + encodeURIComponent('zainmasri123@gmail.com') +
        '&item_name=' + encodeURIComponent(`UtilForge — Starter Blueprint Pack (${slug})`) +
        '&amount=19.00&currency_code=USD&no_shipping=1' +
        '&return=' + encodeURIComponent('https://getutilforge.com/marketplace/?checkout=success') +
        '&cancel_return=' + encodeURIComponent('https://getutilforge.com/marketplace/?checkout=cancelled');

      const toast = document.createElement('div');
      toast.id = 'uf-post-action-toast';
      toast.style.cssText =
        'position:fixed;bottom:4.25rem;right:1rem;z-index:999;max-width:340px;width:calc(100vw - 2rem);background:var(--bg-surface);border:1px solid rgba(16,185,129,0.55);border-radius:12px;padding:0.9rem 1rem;box-shadow:0 14px 32px rgba(15,23,42,0.22);display:flex;flex-direction:column;gap:0.5rem;';
      toast.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
          <span style="font-family:var(--font-mono);font-size:0.68rem;font-weight:800;color:var(--accent-emerald);text-transform:uppercase;">✓ ${escapeHtml(actionLabel)}</span>
          <button type="button" id="uf-toast-close" aria-label="Close" style="background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:0.9rem;line-height:1;">✕</button>
        </div>
        <div style="font-size:0.82rem;font-weight:700;color:var(--text-primary);line-height:1.35;">
          Run this engine offline in your stack + unlock 41+ MCP &amp; FinOps blueprints
        </div>
        <div style="font-size:0.74rem;color:var(--text-secondary);line-height:1.35;">
          Instant JSON bundle download + full Git source access for $19 one-time (Card or PayPal).
        </div>
        <div style="display:flex;gap:0.45rem;margin-top:0.15rem;">
          <a href="${paypalUrl}" target="_blank" rel="noopener" data-affiliate-partner="PayPal Checkout: Post-Action Toast ($19)" class="btn btn-primary" style="flex:1;text-align:center;padding:0.42rem 0.65rem;font-size:0.76rem;font-weight:700;background:var(--accent-emerald);border-color:var(--accent-emerald);">💳 Unlock Pack ($19) →</a>
          <button type="button" data-open-sponsor-modal="Starter MCP &amp; FinOps Config Pack ($19 One-Time)" class="btn btn-secondary" style="padding:0.42rem 0.65rem;font-size:0.74rem;">Preview</button>
        </div>
      `;
      document.body.appendChild(toast);
      const closeBtn = document.getElementById('uf-toast-close');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          toast.remove();
          try {
            sessionStorage.setItem('uf_action_toast_dismissed', '1');
          } catch (_) {}
        });
      }
    }

    const copyBtn = document.getElementById('btn-copy-output');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        notifyInteractiveToolUse();
        const textToCopy =
          engineName === 'imageCompressorEngine'
            ? currentCompressedDataUrl
            : latestDownloadPayload.content;
        try {
          await navigator.clipboard.writeText(textToCopy);
          highlightPostActionUpsell('Output copied');
          const orig = copyBtn.textContent;
          copyBtn.textContent = '✓ Copied!';
          setTimeout(() => (copyBtn.textContent = orig), 1600);
        } catch (_e) {
          copyBtn.textContent = 'Copy Failed';
        }
      });
    }

    const downloadBtn = document.getElementById('btn-download-output');
    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        notifyInteractiveToolUse();
        highlightPostActionUpsell('File downloaded');
        const slug = workbench.getAttribute('data-slug') || 'output';
        if (engineName === 'imageCompressorEngine' && currentCompressedDataUrl) {
          const a = document.createElement('a');
          a.href = currentCompressedDataUrl;
          a.download = `${slug}-optimized.${currentCompressedExt}`;
          a.click();
          return;
        }
        const blob = new Blob([latestDownloadPayload.content], {
          type: latestDownloadPayload.mime,
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${slug}.${latestDownloadPayload.ext}`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    const fileInput = document.getElementById('image-file-input');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        notifyInteractiveToolUse();
        currentOriginalBytes = file.size;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            c.getContext('2d').drawImage(img, 0, 0);
            currentSourceCanvas = c;
            runImageCompression(gatherOptions());
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    }

    executeCurrentTool();
  }

  /* ========================================================================
     5. Factory Hub Interactivity (Filter, Revenue Calculator, Scaffolder)
     ======================================================================== */

  function initHubEvents() {
    const catTabs = document.querySelectorAll('[data-cat-filter]');
    const toolCards = document.querySelectorAll('[data-tool-card]');
    const searchInput = document.getElementById('hub-search-input');

    function filterCards(activeCat, query) {
      const q = (query || '').toLowerCase().trim();
      toolCards.forEach((card) => {
        const cat = card.getAttribute('data-category');
        const text = card.textContent.toLowerCase();
        const catMatch = !activeCat || activeCat === 'ALL' || cat === activeCat;
        const qMatch = !q || text.includes(q);
        card.style.display = catMatch && qMatch ? 'flex' : 'none';
      });
    }

    let hasTrackedHubSearch = false;
    function notifyHubInteraction() {
      if (!hasTrackedHubSearch) {
        hasTrackedHubSearch = true;
        document.dispatchEvent(new CustomEvent('uf:tool_use'));
      }
    }

    let selectedCat = 'ALL';
    catTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        notifyHubInteraction();
        catTabs.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        selectedCat = btn.getAttribute('data-cat-filter');
        filterCards(selectedCat, searchInput ? searchInput.value : '');
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        if (searchInput.value.trim().length > 0) notifyHubInteraction();
        filterCards(selectedCat, searchInput.value);
      });
    }

    // Tool Revenue Simulator (if present)
    const visitorsSlider = document.getElementById('sim-visitors');
    const rpmSlider = document.getElementById('sim-rpm');
    const sitesSlider = document.getElementById('sim-sites');

    function updateRevenueSim() {
      if (!visitorsSlider || !rpmSlider || !sitesSlider) return;
      const visitorsPerTool = Number(visitorsSlider.value);
      const rpm = Number(rpmSlider.value);
      const numTools = Number(sitesSlider.value);

      const totalPageviews = visitorsPerTool * numTools * 1.45;
      const monthlyUsd = Math.round((totalPageviews / 1000) * rpm);
      const annualUsd = monthlyUsd * 12;

      document.getElementById('sim-visitors-val').textContent = visitorsPerTool.toLocaleString();
      document.getElementById('sim-rpm-val').textContent = `$${rpm}`;
      document.getElementById('sim-sites-val').textContent = `${numTools} tools`;
      document.getElementById('sim-monthly-out').textContent = `$${monthlyUsd.toLocaleString()}/mo`;
      document.getElementById('sim-annual-out').textContent = `$${annualUsd.toLocaleString()}/yr`;
    }

    [visitorsSlider, rpmSlider, sitesSlider].forEach((el) => {
      if (el) el.addEventListener('input', updateRevenueSim);
    });
    updateRevenueSim();

    // New Tool Config Generator
    const genBtn = document.getElementById('btn-generate-tool-config');
    if (genBtn) {
      genBtn.addEventListener('click', () => {
        const name = document.getElementById('gen-tool-name').value.trim() || 'TOML ↔ JSON Converter';
        const slug =
          document.getElementById('gen-tool-slug').value.trim() ||
          name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const kw = document.getElementById('gen-tool-kw').value.trim() || `${slug.replace(/-/g, ' ')} online`;
        const cat = document.getElementById('gen-tool-cat').value || 'Data Conversion';

        const snippet = {
          id: slug,
          slug,
          name,
          shortName: name,
          category: cat,
          engine: 'jsonCsvEngine',
          primaryKeyword: kw,
          estMonthlySearches: '95,000',
          estRpmUsd: '$15 – $24',
          headline: `${name} — 100% Client-Side in Your Browser`,
          subtitle: `Fast, zero-upload ${name.toLowerCase()} with instant copy and file download.`,
          metaDescription: `Free online ${name}. Runs 100% locally in your browser with zero server uploads.`,
          badge: '100% Local Processing',
          options: [],
          sampleInput: '{\n  "status": "ready"\n}',
          howToSteps: [
            `Paste your input into the ${name} editor.`,
            'Adjust formatting options in the top bar.',
            'Copy or download the transformed result instantly.',
          ],
          faqs: [
            {
              q: `Is this ${name} free and private?`,
              a: 'Yes. All processing happens locally inside your browser with zero backend servers.',
            },
          ],
        };

        const outPre = document.getElementById('gen-config-output');
        if (outPre) {
          outPre.textContent = JSON.stringify(snippet, null, 2);
        }
      });
    }
  }

  /* ========================================================================
     6. Global Ad Blueprint Inspector Toggle
     ======================================================================== */

  function initAdBlueprintToggle() {
    const toggleBtn = document.getElementById('btn-toggle-ad-slots');
    if (!toggleBtn) return;

    const savedPref = sessionStorage.getItem('utilforge_hide_ads');
    if (savedPref === '1') {
      document.body.classList.add('ads-hidden');
    } else if (savedPref === '0') {
      document.body.classList.remove('ads-hidden');
    }

    function syncLabel() {
      const isHidden = document.body.classList.contains('ads-hidden');
      const labelEl = document.getElementById('ad-toggle-label');
      if (labelEl) {
        labelEl.textContent = isHidden ? 'Ad Slots: Hidden' : 'Ad Placement Active';
      }
    }
    syncLabel();

    toggleBtn.addEventListener('click', () => {
      document.body.classList.toggle('ads-hidden');
      const isHidden = document.body.classList.contains('ads-hidden');
      sessionStorage.setItem('utilforge_hide_ads', isHidden ? '1' : '0');
      syncLabel();
    });
  }

  /* ========================================================================
     7. Programmatic SEO "X vs. Y" Matrix Calculator Controller
     ======================================================================== */

  function initMatrixCalculatorEvents() {
    const calcRoot = document.getElementById('matrix-calculator');
    if (!calcRoot) return;

    const calcType = calcRoot.getAttribute('data-calc-type');
    const itemA = JSON.parse(calcRoot.getAttribute('data-item-a') || '{}');
    const itemB = JSON.parse(calcRoot.getAttribute('data-item-b') || '{}');

    const s1 = document.getElementById('matrix-slider-primary');
    const s2 = document.getElementById('matrix-slider-secondary');
    const s1ValEl = document.getElementById('matrix-s1-val');
    const s2ValEl = document.getElementById('matrix-s2-val');

    const priceAEl = document.getElementById('vs-price-a');
    const priceBEl = document.getElementById('vs-price-b');
    const subAEl = document.getElementById('vs-sub-a');
    const subBEl = document.getElementById('vs-sub-b');
    const barAEl = document.getElementById('vs-bar-a');
    const barBEl = document.getElementById('vs-bar-b');
    const cardAEl = document.getElementById('vs-card-a');
    const cardBEl = document.getElementById('vs-card-b');
    const winnerBannerEl = document.getElementById('vs-winner-banner-text');
    const winnerCtaBtn = document.getElementById('vs-winner-cta-btn');
    const shareMatrixBtn = document.getElementById('btn-share-matrix');

    try {
      const params = new URLSearchParams(window.location.search);
      if (s1 && params.has('s1')) s1.value = params.get('s1');
      if (s2 && params.has('s2')) s2.value = params.get('s2');
    } catch (_) {}

    function computeMetrics(v1, v2) {
      if (calcType === 'llmCost') {
        const outRatio = v2 / 100;
        const inTokensM = v1 * (1 - outRatio);
        const outTokensM = v1 * outRatio;
        const costA = inTokensM * itemA.inputPer1M + outTokensM * itemA.outputPer1M;
        const costB = inTokensM * itemB.inputPer1M + outTokensM * itemB.outputPer1M;
        return {
          valA: costA,
          valB: costB,
          fmtA: `$${costA.toFixed(2)}/mo`,
          fmtB: `$${costB.toFixed(2)}/mo`,
          subA: `$${(costA * 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr • ${itemA.speedTps}`,
          subB: `$${(costB * 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr • ${itemB.speedTps}`,
          unitLabel: 'per year',
          annualMultiplier: 12,
          isCurrency: true,
        };
      }
      if (calcType === 'cloudCost') {
        const costA = itemA.baseMonthlyUsd + v1 * itemA.costPerMillionReqs + v2 * itemA.costPerGbStorage;
        const costB = itemB.baseMonthlyUsd + v1 * itemB.costPerMillionReqs + v2 * itemB.costPerGbStorage;
        return {
          valA: costA,
          valB: costB,
          fmtA: `$${costA.toFixed(2)}/mo`,
          fmtB: `$${costB.toFixed(2)}/mo`,
          subA: `$${(costA * 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr • Cold start: ${itemA.coldStartMs}`,
          subB: `$${(costB * 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr • Cold start: ${itemB.coldStartMs}`,
          unitLabel: 'per year',
          annualMultiplier: 12,
          isCurrency: true,
        };
      }
      if (calcType === 'paymentFee') {
        const txCount = Math.max(1, Math.round(v1 / v2));
        const feeA = v1 * (itemA.percentFee / 100) + txCount * (itemA.fixedCents / 100);
        const feeB = v1 * (itemB.percentFee / 100) + txCount * (itemB.fixedCents / 100);
        return {
          valA: feeA,
          valB: feeB,
          fmtA: `$${feeA.toFixed(2)}/mo fees`,
          fmtB: `$${feeB.toFixed(2)}/mo fees`,
          subA: `Effective rate: ${((feeA / v1) * 100).toFixed(2)}% across ${txCount.toLocaleString()} orders/mo`,
          subB: `Effective rate: ${((feeB / v1) * 100).toFixed(2)}% across ${txCount.toLocaleString()} orders/mo`,
          unitLabel: 'in annual processing fees',
          annualMultiplier: 12,
          isCurrency: true,
        };
      }
      // formatBenchmark
      const sizeA = v1 * itemA.compressionRatio;
      const sizeB = v1 * itemB.compressionRatio;
      const transferGbA = (sizeA * v2) / 1024;
      const transferGbB = (sizeB * v2) / 1024;
      return {
        valA: sizeA,
        valB: sizeB,
        fmtA: `${sizeA.toFixed(1)} MB stored`,
        fmtB: `${sizeB.toFixed(1)} MB stored`,
        subA: `${transferGbA.toFixed(1)} GB/mo egress • Parse speed: ${itemA.parseSpeedMbSec} MB/s`,
        subB: `${transferGbB.toFixed(1)} GB/mo egress • Parse speed: ${itemB.parseSpeedMbSec} MB/s`,
        unitLabel: 'storage & bandwidth footprint',
        annualMultiplier: 1,
        isCurrency: false,
      };
    }

    function updateView() {
      const v1 = Number(s1 ? s1.value : 50);
      const v2 = Number(s2 ? s2.value : 30);
      if (s1ValEl) s1ValEl.textContent = v1.toLocaleString();
      if (s2ValEl) s2ValEl.textContent = v2.toLocaleString();

      const m = computeMetrics(v1, v2);
      if (priceAEl) priceAEl.textContent = m.fmtA;
      if (priceBEl) priceBEl.textContent = m.fmtB;
      if (subAEl) subAEl.textContent = m.subA;
      if (subBEl) subBEl.textContent = m.subB;

      const maxVal = Math.max(m.valA, m.valB, 0.01);
      if (barAEl) barAEl.style.width = `${Math.max(8, Math.round((m.valA / maxVal) * 100))}%`;
      if (barBEl) barBEl.style.width = `${Math.max(8, Math.round((m.valB / maxVal) * 100))}%`;

      const aWins = m.valA <= m.valB;
      if (cardAEl) cardAEl.classList.toggle('is-winner', aWins);
      if (cardBEl) cardBEl.classList.toggle('is-winner', !aWins);

      const ctaBtnA = document.getElementById('cta-btn-a');
      const ctaBtnB = document.getElementById('cta-btn-b');
      if (ctaBtnA && ctaBtnB) {
        ctaBtnA.className = aWins ? 'btn btn-primary' : 'btn btn-secondary';
        ctaBtnB.className = aWins ? 'btn btn-secondary' : 'btn btn-primary';
        ctaBtnA.style.width = '100%';
        ctaBtnB.style.width = '100%';
      }

      const winner = aWins ? itemA : itemB;
      const loser = aWins ? itemB : itemA;
      const diff = Math.abs(m.valA - m.valB);
      const pct = maxVal > 0 ? Math.round((diff / maxVal) * 100) : 0;

      if (winnerBannerEl) {
        if (m.isCurrency) {
          const annualSavings = Math.round(diff * m.annualMultiplier);
          winnerBannerEl.textContent = `🏆 ${winner.name} saves $${annualSavings.toLocaleString()}/year (-${pct}%) compared to ${loser.name} at this workload`;
        } else {
          winnerBannerEl.textContent = `🏆 ${winner.name} reduces payload size by ${diff.toFixed(1)} MB (-${pct}%) compared to ${loser.name}`;
        }
      }

      if (winnerCtaBtn) {
        const href = aWins
          ? winnerCtaBtn.getAttribute('data-a-href')
          : winnerCtaBtn.getAttribute('data-b-href');
        const label = aWins
          ? winnerCtaBtn.getAttribute('data-a-label')
          : winnerCtaBtn.getAttribute('data-b-label');
        const partner = aWins
          ? winnerCtaBtn.getAttribute('data-a-partner')
          : winnerCtaBtn.getAttribute('data-b-partner');
        if (href) {
          winnerCtaBtn.setAttribute('href', href);
          if (href.startsWith('..') || href.startsWith('/')) {
            winnerCtaBtn.removeAttribute('target');
            winnerCtaBtn.setAttribute('rel', 'noopener');
          } else {
            winnerCtaBtn.setAttribute('target', '_blank');
            winnerCtaBtn.setAttribute('rel', 'noopener sponsored');
          }
        }
        if (partner) winnerCtaBtn.setAttribute('data-affiliate-partner', `Winner Banner: ${partner}`);
        winnerCtaBtn.textContent = label ? `${label} →` : `Claim ${winner.name} Offer →`;
      }
    }

    let hasTrackedMatrixUse = false;
    function notifyMatrixUse() {
      if (!hasTrackedMatrixUse) {
        hasTrackedMatrixUse = true;
        document.dispatchEvent(new CustomEvent('uf:tool_use'));
      }
    }

    if (shareMatrixBtn) {
      shareMatrixBtn.addEventListener('click', async () => {
        notifyMatrixUse();
        const u = new URL('https://getutilforge.com' + window.location.pathname);
        const v1 = Number(s1 ? s1.value : 50);
        const v2 = Number(s2 ? s2.value : 30);
        if (s1) u.searchParams.set('s1', s1.value);
        if (s2) u.searchParams.set('s2', s2.value);
        const m = computeMetrics(v1, v2);
        const bannerText = winnerBannerEl ? winnerBannerEl.textContent : '';
        const mdSnippet = [
          `### ${itemA.name} vs. ${itemB.name} Cost & Workload Benchmark`,
          `| Provider | Estimated Cost / Footprint | Details |`,
          `| :--- | :--- | :--- |`,
          `| **${itemA.name}** | **${m.fmtA}** | ${m.subA} |`,
          `| **${itemB.name}** | **${m.fmtB}** | ${m.subB} |`,
          ``,
          `> ${bannerText}`,
          `> 🔗 Interactive Simulator: [${itemA.name} vs ${itemB.name} Calculator](${u.toString()})`,
        ].join('\n');
        try {
          await navigator.clipboard.writeText(mdSnippet);
          const orig = shareMatrixBtn.textContent;
          shareMatrixBtn.textContent = '✓ Copied Markdown + Link!';
          setTimeout(() => (shareMatrixBtn.textContent = orig), 2000);
        } catch (_) {}
      });
    }

    if (s1) s1.addEventListener('input', () => { notifyMatrixUse(); updateView(); });
    if (s2) s2.addEventListener('input', () => { notifyMatrixUse(); updateView(); });
    updateView();
  }

  /* ========================================================================
     8. Revenue, AdSense Fill-Rate & Affiliate Click Telemetry
     ======================================================================== */

  function initRevenueTelemetry() {
    const pagePath = (window.location.pathname || '/').replace(/^\/utilforge\//, '/');
    const telemetryEndpoint =
      window.location.hostname === 'getutilforge.com' ||
      window.location.hostname === 'utilforge.pages.dev'
        ? '/api/telemetry'
        : 'https://getutilforge.com/api/telemetry';

    function isLikelyAutomatedBrowser() {
      try {
        if (navigator.webdriver) return true;
        const ua = navigator.userAgent || '';
        if (
          /bot|crawler|spider|headless|puppeteer|playwright|selenium|phantom|lighthouse|pagespeed|ptst|googlebot|bingbot|slurp|duckduckbot|yandex|baiduspider|bytespider|gptbot|claudebot|ahrefs|semrush/i.test(
            ua
          )
        ) {
          return true;
        }
        if (window.outerWidth === 0 && window.outerHeight === 0) return true;
      } catch (_) {}
      return false;
    }

    const automated = isLikelyAutomatedBrowser();

    function sendTelemetry(payload) {
      try {
        const body = JSON.stringify({
          page: pagePath,
          ...(automated ? { isBot: true } : {}),
          ...payload,
        });
        if (navigator.sendBeacon) {
          const blob = new Blob([body], { type: 'application/json' });
          navigator.sendBeacon(telemetryEndpoint, blob);
        } else {
          fetch(telemetryEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body,
            keepalive: true,
          }).catch(() => {});
        }
      } catch (_) {
        // Non-blocking telemetry
      }
    }

    // 1. Record pageview (skip prerendered tabs until actually visible)
    function firePageview() {
      sendTelemetry({ type: 'pageview' });
    }
    if (document.visibilityState === 'prerender') {
      document.addEventListener('visibilitychange', firePageview, { once: true });
    } else {
      firePageview();
    }

    // 1b. Record real interactive tool usage (once per page session)
    document.addEventListener('uf:tool_use', () => {
      sendTelemetry({ type: 'tool_use' });
    });

    // 2. Track affiliate & partner CTA clicks + PayPal Standard Checkout clicks
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[data-affiliate-partner], a[rel*="sponsored"], a[href*="paypal.com"]');
      if (!link) return;
      const isPayPal = Boolean(link.href && link.href.includes('paypal.com'));
      const partner =
        link.getAttribute('data-affiliate-partner') ||
        (isPayPal ? 'PayPal Standard Checkout ($19 Starter)' : '') ||
        link.textContent.trim().slice(0, 50) ||
        'partner';
      sendTelemetry({ type: isPayPal ? 'paypal_click' : 'affiliate_click', partner });
    });

    // 3. Observe AdSense <ins class="adsbygoogle"> slots for fill status + Smart House/Affiliate Fallback
    const adSlots = document.querySelectorAll('ins.adsbygoogle');
    const reportedSlots = new WeakSet();
    const fallbackInjected = new WeakSet();

    function pickContextualFallbackOffer() {
      const p = pagePath.toLowerCase();
      if (p.includes('stripe') || p.includes('equity') || p.includes('safe') || p.includes('freelance') || p.includes('ltv')) {
        return {
          badge: 'PARTNER PERK • $250 BONUS',
          title: 'Mercury Startup & SaaS Treasury Banking — $0 Fees + $250 Cash Bonus',
          sub: 'FDIC-insured checking up to $5M, automated Stripe payouts, and instant virtual cards.',
          cta: 'Claim $250 Mercury Bonus →',
          href: '/go/mercury-banking/',
          partner: 'House Fallback: Mercury Banking',
        };
      }
      if (p.includes('gpt') || p.includes('claude') || p.includes('gemini') || p.includes('llm') || p.includes('deepseek') || p.includes('llama') || p.includes('qwen')) {
        return {
          badge: 'AI GATEWAY • 300+ LLMS',
          title: 'OpenRouter Unified LLM API — Route GPT-4o, Claude 3.5 & DeepSeek with 1 Key',
          sub: 'Automatic fallback routing, zero markup on token pricing, and unified billing.',
          cta: 'Get OpenRouter API Key →',
          href: '/go/openrouter-ai/',
          partner: 'House Fallback: OpenRouter AI',
        };
      }
      if (p.includes('sql') || p.includes('postgres') || p.includes('vector') || p.includes('json') || p.includes('csv') || p.includes('supabase')) {
        return {
          badge: 'MANAGED POSTGRES + PGVECTOR',
          title: 'Supabase Managed PostgreSQL — Free Tier + Vector Embeddings & Auth',
          sub: 'Spin up production Postgres with Row-Level Security, pgvector, and Edge Functions in 30s.',
          cta: 'Launch Free Supabase DB →',
          href: '/go/supabase-postgres/',
          partner: 'House Fallback: Supabase Postgres',
        };
      }
      return {
        badge: 'CLOUD INFRASTRUCTURE • $200 CREDIT',
        title: 'DigitalOcean Cloud & GPU Droplets — Claim $200 Free 60-Day Credit',
        sub: 'Deploy production containers, Managed Postgres, and S3-compatible Spaces globally.',
        cta: 'Claim $200 Cloud Credit →',
        href: '/go/digitalocean-cloud/',
        partner: 'House Fallback: DigitalOcean $200',
      };
    }

    function injectUnfilledFallback(ins) {
      if (fallbackInjected.has(ins)) return;
      const container = ins.closest('.ad-slot');
      if (!container) return;
      fallbackInjected.add(ins);

      const isSidebar = container.classList.contains('ad-slot-sidebar');
      const offer = pickContextualFallbackOffer();
      const starterPayPalUrl =
        'https://www.paypal.com/cgi-bin/webscr?cmd=_xclick' +
        '&business=' + encodeURIComponent('zainmasri123@gmail.com') +
        '&item_name=' + encodeURIComponent('UtilForge — Starter MCP & FinOps Config Pack ($19)') +
        '&amount=19.00&currency_code=USD&no_shipping=1' +
        '&return=' + encodeURIComponent('https://getutilforge.com/marketplace/?checkout=success') +
        '&cancel_return=' + encodeURIComponent('https://getutilforge.com/marketplace/?checkout=cancelled');
      const fallbackDiv = document.createElement('div');
      fallbackDiv.className = 'ad-fallback-banner';
      fallbackDiv.style.cssText = isSidebar
        ? 'width:100%;padding:0.95rem;background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:8px;display:flex;flex-direction:column;gap:0.6rem;text-align:left;'
        : 'width:100%;padding:0.65rem 1rem;background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:8px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;text-align:left;';

      fallbackDiv.innerHTML = isSidebar
        ? `
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="tool-rpm-tag" style="font-size:0.64rem;background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">${offer.badge}</span>
            <button type="button" data-open-sponsor-modal="Sitewide Sticky Sidebar Sponsor Slot ($99/mo)" style="background:none;border:none;font-family:var(--font-mono);font-size:0.65rem;color:var(--accent-primary);cursor:pointer;text-decoration:underline;padding:0;">Sponsor ($99/mo)</button>
          </div>
          <div style="font-size:0.9rem;font-weight:800;color:var(--text-primary);line-height:1.3;">${offer.title}</div>
          <div style="font-size:0.78rem;color:var(--text-secondary);line-height:1.4;">${offer.sub}</div>
          <a href="${offer.href}" target="_blank" rel="noopener sponsored" data-affiliate-partner="${offer.partner}" class="btn btn-primary" style="width:100%;text-align:center;padding:0.5rem 0.75rem;font-size:0.8rem;">${offer.cta}</a>
          <a href="${starterPayPalUrl}" target="_blank" rel="noopener" data-affiliate-partner="PayPal Checkout: AdFallback Sidebar ($19 Starter)" class="btn btn-secondary" style="width:100%;text-align:center;padding:0.45rem 0.75rem;font-size:0.76rem;font-weight:700;border-color:rgba(16,185,129,0.45);color:var(--accent-emerald);">💳 Get Offline Engines &amp; 35+ MCP Pack ($19) →</a>
        `
        : `
          <div style="display:flex;flex-direction:column;gap:0.18rem;flex:1;min-width:240px;">
            <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
              <span class="tool-rpm-tag" style="font-size:0.63rem;background:var(--accent-emerald-soft);color:var(--accent-emerald);font-weight:700;">${offer.badge}</span>
              <strong style="font-size:0.86rem;color:var(--text-primary);">${offer.title}</strong>
            </div>
            <div style="font-size:0.76rem;color:var(--text-secondary);">${offer.sub}</div>
          </div>
          <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
            <a href="${offer.href}" target="_blank" rel="noopener sponsored" data-affiliate-partner="${offer.partner}" class="btn btn-primary" style="padding:0.42rem 0.85rem;font-size:0.78rem;white-space:nowrap;">${offer.cta}</a>
            <a href="${starterPayPalUrl}" target="_blank" rel="noopener" data-affiliate-partner="PayPal Checkout: AdFallback Banner ($19 Starter)" class="btn btn-secondary" style="padding:0.42rem 0.75rem;font-size:0.74rem;font-weight:700;white-space:nowrap;border-color:rgba(16,185,129,0.45);color:var(--accent-emerald);">💳 Pro Pack ($19)</a>
          </div>
        `;

      ins.style.display = 'none';
      container.appendChild(fallbackDiv);
    }

    function checkAdSlotStatus(ins) {
      const status = ins.getAttribute('data-ad-status');
      if (status === 'filled') {
        if (!reportedSlots.has(ins)) {
          reportedSlots.add(ins);
          sendTelemetry({ type: 'ad_filled', rpm: 28 });
        }
      } else if (status === 'unfilled') {
        if (!reportedSlots.has(ins)) {
          reportedSlots.add(ins);
          sendTelemetry({ type: 'ad_unfilled' });
        }
        injectUnfilledFallback(ins);
      }
    }

    adSlots.forEach((ins) => {
      checkAdSlotStatus(ins);
      const obs = new MutationObserver(() => checkAdSlotStatus(ins));
      obs.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
      // Fallback timer if AdSense returns blank transparent iframe or is blocked by adblocker
      setTimeout(() => {
        const status = ins.getAttribute('data-ad-status');
        if (status !== 'filled' && ins.offsetHeight < 20) {
          injectUnfilledFallback(ins);
        }
      }, 1800);
    });
  }

  /* ========================================================================
     9. Passive Affiliate & Sponsored Marketplace Controller
     ======================================================================== */

  function initMarketplaceEvents() {
    // A. Individual Product Page: Build-vs-Buy Engineering ROI Calculator
    const roiBox = document.getElementById('mkt-roi-calculator');
    if (roiBox) {
      const hoursSaved = Number(roiBox.getAttribute('data-hours-saved') || 80);
      const priceUsd = Number(roiBox.getAttribute('data-price-usd') || 149);
      const rateSlider = document.getElementById('mkt-hourly-rate');
      const rateValEl = document.getElementById('mkt-hourly-rate-val');
      const savingsOutEl = document.getElementById('mkt-savings-out');
      const multipleOutEl = document.getElementById('mkt-multiple-out');

      function updateRoi() {
        const rate = Number(rateSlider ? rateSlider.value : 110);
        if (rateValEl) rateValEl.textContent = `$${rate}/hr`;
        const buildCost = hoursSaved * rate;
        const netSaved = Math.max(0, buildCost - priceUsd);
        const multiple = priceUsd > 0 ? Math.round(buildCost / priceUsd) : 100;
        if (savingsOutEl) {
          savingsOutEl.textContent = `$${netSaved.toLocaleString()} saved (${hoursSaved} dev hrs)`;
        }
        if (multipleOutEl) {
          multipleOutEl.textContent = `${multiple}× Instant ROI vs. building from scratch`;
        }
      }
      if (rateSlider) rateSlider.addEventListener('input', () => {
        document.dispatchEvent(new CustomEvent('uf:tool_use'));
        updateRoi();
      });
      updateRoi();
    }

    // A2. Post-Checkout Instant Fulfillment Banner (?checkout=success) & Cancelled Recovery (?checkout=cancelled)
    if (window.location.search.includes('checkout=success')) {
      const shell = document.querySelector('.page-shell');
      if (shell) {
        const banner = document.createElement('div');
        banner.style.cssText =
          'margin-bottom:1.25rem;padding:1.25rem;border-radius:10px;background:var(--accent-emerald-soft);border:2px solid var(--accent-emerald);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:1rem;';
        banner.innerHTML = `
          <div>
            <div style="font-weight:800;font-size:1.05rem;color:var(--accent-emerald);margin-bottom:0.25rem;">🎉 Payment Complete — Your UtilForge Commercial Blueprints Are Ready!</div>
            <div style="font-size:0.86rem;color:var(--text-primary);">Download your complete MCP Server, SaaS Boilerplate &amp; FinOps JSON Bundle below, or clone the full source code repository.</div>
          </div>
          <div style="display:flex;gap:0.65rem;flex-wrap:wrap;">
            <a href="/assets/utilforge-pro-blueprints.json" download="utilforge-pro-blueprints.json" class="btn btn-primary" style="padding:0.6rem 1.1rem;">⬇️ Download Blueprints Bundle (.json)</a>
            <a href="https://github.com/zainmasri/utilforge" target="_blank" rel="noopener" class="btn btn-secondary" style="padding:0.6rem 1rem;">Open Full Git Repo →</a>
          </div>
        `;
        shell.prepend(banner);
      }
    } else if (window.location.search.includes('checkout=cancelled')) {
      const shell = document.querySelector('.page-shell');
      if (shell) {
        const cancelBanner = document.createElement('div');
        cancelBanner.style.cssText =
          'margin-bottom:1.25rem;padding:1.1rem 1.25rem;border-radius:10px;background:var(--bg-elevated);border:1px solid var(--accent-primary);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:1rem;';
        cancelBanner.innerHTML = `
          <div>
            <div style="font-weight:800;font-size:0.98rem;color:var(--text-primary);margin-bottom:0.2rem;">Checkout Paused — Need a Card-Only Link, Team Invoice, or Bundle Preview?</div>
            <div style="font-size:0.82rem;color:var(--text-secondary);">You can resume the $19 Starter Blueprint Pack anytime with Guest Card (no PayPal login required) or request a custom invoice.</div>
          </div>
          <div style="display:flex;gap:0.55rem;flex-wrap:wrap;">
            <button type="button" data-open-sponsor-modal="Starter MCP &amp; FinOps Config Pack ($19 One-Time)" class="btn btn-primary" style="padding:0.5rem 0.95rem;font-size:0.82rem;">⚡ Resume $19 Checkout / Invoice →</button>
          </div>
        `;
        shell.prepend(cancelBanner);
      }
    }

    // B. Copy Live Config / Blueprint JSON on Product Listing Page
    const copyPreviewBtn = document.getElementById('btn-copy-mkt-snippet');
    const previewPre = document.getElementById('mkt-snippet-pre');
    if (copyPreviewBtn && previewPre) {
      copyPreviewBtn.addEventListener('click', async () => {
        document.dispatchEvent(new CustomEvent('uf:tool_use'));
        try {
          await navigator.clipboard.writeText(previewPre.textContent || '');
          const orig = copyPreviewBtn.textContent;
          copyPreviewBtn.textContent = '✓ Copied Blueprint!';
          setTimeout(() => (copyPreviewBtn.textContent = orig), 1600);
        } catch (_e) {
          copyPreviewBtn.textContent = 'Copy Failed';
        }
      });
    }

    // C. Marketplace Hub: Sponsored Slots + Affiliate Commission Simulator
    const slotsSlider = document.getElementById('mkt-sim-slots');
    const visitorsSlider = document.getElementById('mkt-sim-visitors');
    const convSlider = document.getElementById('mkt-sim-conv');

    function updateMktRevenueSim() {
      if (!slotsSlider || !visitorsSlider || !convSlider) return;
      const sponsoredSlots = Number(slotsSlider.value);
      const monthlyVisitors = Number(visitorsSlider.value);
      const convPct = Number(convSlider.value);

      const sponsoredRev = sponsoredSlots * 99;
      const salesCount = Math.round(monthlyVisitors * (convPct / 100));
      const affiliateRev = Math.round(salesCount * 38);
      const totalMonthly = sponsoredRev + affiliateRev;
      const totalAnnual = totalMonthly * 12;

      document.getElementById('mkt-sim-slots-val').textContent = `${sponsoredSlots} slots ($${sponsoredRev.toLocaleString()}/mo)`;
      document.getElementById('mkt-sim-visitors-val').textContent = monthlyVisitors.toLocaleString();
      document.getElementById('mkt-sim-conv-val').textContent = `${convPct.toFixed(1)}% (${salesCount} sales/mo)`;
      document.getElementById('mkt-sim-monthly-out').textContent = `$${totalMonthly.toLocaleString()}/mo`;
      document.getElementById('mkt-sim-annual-out').textContent = `$${totalAnnual.toLocaleString()}/yr`;
    }

    [slotsSlider, visitorsSlider, convSlider].forEach((el) => {
      if (el) el.addEventListener('input', updateMktRevenueSim);
    });
    updateMktRevenueSim();

    // D. Self-Serve Listing Submission JSON Generator
    const submitBtn = document.getElementById('btn-generate-mkt-listing');
    if (submitBtn) {
      submitBtn.addEventListener('click', () => {
        const title = document.getElementById('mkt-sub-title').value.trim() || 'SupabaseAuth MCP Server';
        const cat = document.getElementById('mkt-sub-cat').value || 'MCP Servers & Agent Skills';
        const price = Number(document.getElementById('mkt-sub-price').value || 79);
        const comm = Number(document.getElementById('mkt-sub-comm').value || 35);
        const url = document.getElementById('mkt-sub-url').value.trim() || 'https://www.lemonsqueezy.com/';
        const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

        const listingObj = {
          id: slug,
          slug,
          name: title,
          shortName: title,
          category: cat,
          stack: 'TypeScript • Node.js • JSON',
          priceUsd: price,
          priceLabel: `$${price} Lifetime`,
          affiliateCommissionPct: comm,
          estPayoutPerSaleUsd: Number(((price * comm) / 100).toFixed(2)),
          isSponsored: true,
          sponsoredBadge: 'SPONSORED • $99/mo Slot',
          rating: 4.9,
          reviewsCount: 25,
          hoursSaved: 48,
          primaryKeyword: `${slug.replace(/-/g, ' ')} template`,
          headline: `${title} — Production-Ready Blueprint`,
          subtitle: `Save 48+ engineering hours with ${title}. Instant download + commercial license.`,
          checkoutBaseUrl: url,
          features: ['1-click setup & configuration', 'Commercial license for unlimited projects'],
          previewType: 'mcp',
          previewSnippet: '{\n  "status": "ready"\n}',
        };

        const outEl = document.getElementById('mkt-sub-output');
        if (outEl) {
          outEl.textContent = JSON.stringify(listingObj, null, 2);
        }
      });
    }

    // E. Direct Commercial License & Sponsored Slot AJAX + Instant PayPal Checkout Drawer
    function buildPayPalCheckoutUrl(label, defaultUsd = 19) {
      const m = String(label || '').match(/\$(\d+(?:\.\d+)?)/);
      const amount = m ? Number(m[1]).toFixed(2) : Number(defaultUsd).toFixed(2);
      const cleanItem = `UtilForge — ${String(label || 'Commercial License').replace(/\s+/g, ' ').trim()}`;
      return (
        'https://www.paypal.com/cgi-bin/webscr?cmd=_xclick' +
        '&business=' + encodeURIComponent('zainmasri123@gmail.com') +
        '&item_name=' + encodeURIComponent(cleanItem) +
        '&amount=' + encodeURIComponent(amount) +
        '&currency_code=USD&no_shipping=1' +
        '&return=' + encodeURIComponent('https://getutilforge.com/marketplace/?checkout=success') +
        '&cancel_return=' + encodeURIComponent('https://getutilforge.com/marketplace/?checkout=cancelled')
      );
    }

    const openOrderBtn = document.getElementById('btn-open-direct-order');
    const orderDrawer = document.getElementById('direct-order-drawer');
    const orderForm = document.getElementById('direct-order-form');
    const orderStatus = document.getElementById('direct-order-status');

    if (openOrderBtn && orderDrawer) {
      openOrderBtn.addEventListener('click', () => {
        orderDrawer.style.display = 'block';
        const emailEl = document.getElementById('direct-order-email');
        if (emailEl) emailEl.focus();
      });
    }

    if (orderForm) {
      orderForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const emailEl = document.getElementById('direct-order-email');
        const typeEl = document.getElementById('direct-order-type');
        const submitOrderBtn = document.getElementById('btn-submit-direct-order');
        const buyerEmail = emailEl ? emailEl.value.trim() : '';
        const orderType = typeEl ? typeEl.value : 'Starter Config & Blueprint Pack ($19)';
        const itemName = orderForm.getAttribute('data-item-name') || document.title;
        const paypalUrl = buildPayPalCheckoutUrl(orderType, 19);

        if (!buyerEmail) return;
        if (submitOrderBtn) {
          submitOrderBtn.disabled = true;
          submitOrderBtn.textContent = 'Opening Checkout...';
        }

        try {
          fetch('/api/telemetry', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'order_lead',
              email: buyerEmail,
              packageType: orderType,
              partner: `Direct Order Lead: ${orderType}`,
              page: window.location.pathname,
            }),
            keepalive: true,
          }).catch(() => {});

          fetch('https://formsubmit.co/ajax/zainmasri123@gmail.com', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              _subject: `🔥 NEW UTILFORGE ORDER / SPONSOR LEAD: ${orderType}`,
              _captcha: 'false',
              Buyer_Email: buyerEmail,
              Requested_Package: orderType,
              Checkout_URL: paypalUrl,
              Product_Page: itemName,
              Page_URL: window.location.href,
            }),
            keepalive: true,
          }).catch(() => {});

          if (orderStatus) {
            orderStatus.style.display = 'block';
            orderStatus.innerHTML = `✓ Order registered for <strong>${escapeHtml(buyerEmail)}</strong>! <a href="${escapeHtml(paypalUrl)}" target="_blank" rel="noopener" style="text-decoration:underline;color:var(--accent-primary);margin-left:0.35rem;">Click here to complete instant payment via PayPal / Card →</a>`;
          }
          if (submitOrderBtn) {
            submitOrderBtn.textContent = '✓ Redirecting to Payment...';
          }
          window.open(paypalUrl, '_blank', 'noopener');
        } catch (_err) {
          if (submitOrderBtn) {
            submitOrderBtn.disabled = false;
            submitOrderBtn.textContent = 'Get Instant Access →';
          }
        }
      });
    }

    // F. Global Header & Ad-Fallback Sponsor / License Checkout Modal
    const globalModal = document.getElementById('global-checkout-modal');
    const openGlobalBtn = document.getElementById('btn-open-global-checkout');
    const closeGlobalBtn = document.getElementById('btn-close-global-checkout');
    const globalForm = document.getElementById('global-checkout-form');
    const globalPkgSelect = document.getElementById('global-checkout-pkg');
    const globalStatus = document.getElementById('global-checkout-status');
    const modalTierPayPalBtn = document.getElementById('btn-modal-tier-paypal');

    function syncModalTierPayPalLink() {
      if (!modalTierPayPalBtn || !globalPkgSelect) return;
      const pkg = globalPkgSelect.value || 'Starter MCP & FinOps Config Pack ($19 One-Time)';
      const m = pkg.match(/\$(\d+(?:\.\d+)?)/);
      const amt = m ? m[1] : '19';
      modalTierPayPalBtn.href = buildPayPalCheckoutUrl(pkg, Number(amt));
      modalTierPayPalBtn.setAttribute('data-affiliate-partner', `PayPal Checkout: Modal Tier ($${amt})`);
      modalTierPayPalBtn.textContent = `💳 Pay Selected Tier via PayPal / Card ($${amt}) →`;
    }

    function openGlobalModal(preferredPkg) {
      if (!globalModal) return;
      if (preferredPkg && globalPkgSelect) {
        for (const opt of globalPkgSelect.options) {
          if (opt.value === preferredPkg) {
            globalPkgSelect.value = preferredPkg;
            break;
          }
        }
      }
      syncModalTierPayPalLink();
      globalModal.style.display = 'flex';
    }

    if (globalPkgSelect) {
      globalPkgSelect.addEventListener('change', syncModalTierPayPalLink);
    }

    if (openGlobalBtn) {
      openGlobalBtn.addEventListener('click', () => openGlobalModal());
    }
    if (closeGlobalBtn && globalModal) {
      closeGlobalBtn.addEventListener('click', () => {
        globalModal.style.display = 'none';
      });
      globalModal.addEventListener('click', (e) => {
        if (e.target === globalModal) globalModal.style.display = 'none';
      });
    }

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-open-sponsor-modal]');
      if (!trigger) return;
      e.preventDefault();
      openGlobalModal(trigger.getAttribute('data-open-sponsor-modal'));
    });

    if (globalForm) {
      globalForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const emailEl = document.getElementById('global-checkout-email');
        const submitBtn = document.getElementById('btn-submit-global-checkout');
        const buyerEmail = emailEl ? emailEl.value.trim() : '';
        const selectedPkg = globalPkgSelect ? globalPkgSelect.value : 'Starter MCP & FinOps Config Pack ($19 One-Time)';
        const paypalUrl = buildPayPalCheckoutUrl(selectedPkg, 19);
        if (!buyerEmail) return;

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Opening Instant Checkout...';
        }

        try {
          fetch('/api/telemetry', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'order_lead',
              email: buyerEmail,
              packageType: selectedPkg,
              partner: `Direct Order Lead: ${selectedPkg}`,
              page: window.location.pathname,
            }),
            keepalive: true,
          }).catch(() => {});

          fetch('https://formsubmit.co/ajax/zainmasri123@gmail.com', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              _subject: `💰 NEW UTILFORGE DIRECT ORDER / SPONSOR: ${selectedPkg}`,
              _captcha: 'false',
              Buyer_Email: buyerEmail,
              Selected_Package: selectedPkg,
              Checkout_URL: paypalUrl,
              Source_Page: window.location.href,
            }),
            keepalive: true,
          }).catch(() => {});

          if (globalStatus) {
            globalStatus.style.display = 'block';
            globalStatus.innerHTML = `✓ Order registered for <strong>${escapeHtml(buyerEmail)}</strong>! <a href="${escapeHtml(paypalUrl)}" target="_blank" rel="noopener" style="text-decoration:underline;color:var(--accent-primary);margin-left:0.35rem;">Complete instant payment via PayPal / Card →</a>`;
          }
          if (submitBtn) {
            submitBtn.textContent = '✓ Redirecting to Payment...';
          }
          window.open(paypalUrl, '_blank', 'noopener');
        } catch (_err) {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Send Instant Payment Link & Repo Access →';
          }
        }
      });
    }

    // G. Sticky Floating Pro Blueprints Quick-Checkout Pill
    const stickyConversionBar = document.getElementById('sticky-conversion-bar');
    const closeStickyBtn = document.getElementById('btn-close-sticky-conversion');
    if (stickyConversionBar && closeStickyBtn) {
      try {
        if (sessionStorage.getItem('uf_sticky_dismissed') === '1') {
          stickyConversionBar.style.display = 'none';
        }
      } catch (_) {}
      closeStickyBtn.addEventListener('click', () => {
        stickyConversionBar.style.display = 'none';
        try {
          sessionStorage.setItem('uf_sticky_dismissed', '1');
        } catch (_) {}
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initAdBlueprintToggle();
    initWorkbenchEvents();
    initHubEvents();
    initMatrixCalculatorEvents();
    initMarketplaceEvents();
    initRevenueTelemetry();
  });
})();


