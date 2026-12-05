/**
 * Opt-in per post with `heading_subtitle: true` in front matter: an h2 / h3 / h4
 * written as "Title：Subtitle" (or "Title: Subtitle") shows the subtitle on its
 * own line in smaller type, without the colon. The TOC shows the title only.
 *
 * Runs on rendered HTML, so heading ids (and links to them) stay the same.
 */
var HEADING_RE = /<(h[2-4]) id="([^"]*)"([^>]*)>((?:(?!<\/\1>)[\s\S])*)<\/\1>/g;
var COLON_RE = /：|:\s+/;

function plainText(html) {
  return html.replace(/<[^>]+>/g, '').trim();
}

// split at the first colon that is in text, not inside a tag's attributes
function splitHeading(inner) {
  var parts = inner.split(/(<[^>]+>)/g);
  for (var i = 0; i < parts.length; i += 2) {
    var m = parts[i].match(COLON_RE);
    if (!m) continue;
    var main = parts.slice(0, i).join('') + parts[i].slice(0, m.index);
    var sub = parts[i].slice(m.index + m[0].length) + parts.slice(i + 1).join('');
    return plainText(main) && plainText(sub) ? { main: main, sub: sub } : null;
  }
  return null;
}

function addSubtitles(html) {
  return html.replace(HEADING_RE, function (full, tag, id, attrs, inner) {
    var split = splitHeading(inner);
    if (!split) return full;
    // plainText keeps entities encoded; only a double quote can still break the attribute
    var toc = /\sdata-toc=/.test(attrs) ? '' : ' data-toc="' + plainText(split.main).replace(/"/g, '&quot;') + '"';
    return '<' + tag + ' id="' + id + '"' + attrs + toc + '>' + split.main +
      '<span class="heading-sub">' + split.sub + '</span></' + tag + '>';
  });
}

hexo.extend.filter.register('after_post_render', function (data) {
  if (data.heading_subtitle) data.content = addSubtitles(data.content);
  return data;
}, 31); // after tocShortTitle.js (priority 30)
