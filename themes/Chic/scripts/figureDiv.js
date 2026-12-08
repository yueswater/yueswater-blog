/**
 * Quarto-style figure syntax:
 *
 *   ::: {#fig-elephant}
 *   ![Caption text, can have **markdown**.](images/elephant.png){width=600}
 *   :::
 *
 * compiles to <figure id="fig-elephant"><img ...><figcaption>...</figcaption></figure>,
 * matching the .post-content figure/figcaption styling in caption.css. The
 * alt text doubles as the caption -- no separate caption line needed. An
 * optional paragraph after a blank line still overrides it if present.
 *
 * A src ending in -light.png also emits its -dark.png twin (class fig-light /
 * fig-dark); post_content.styl shows whichever matches the theme.
 *
 * Figures are auto-numbered in document order per post ("圖 1", "圖 2", ...
 * or "Figure 1", "Figure 2", ... for lang: en posts) and prepended to the caption in bold.
 * Writing "@fig-elephant" anywhere else in the same post's body resolves to
 * a markdown link to that figure showing its number, e.g. "[圖 1](#fig-elephant)"
 * -- mirroring the @label reference syntax Typst uses (see the Typst
 * series' day04 post).
 *
 * The outer `::: {...} ... :::` fence is parsed by the shared lib/fencedDiv
 * helper (also used by problemDiv.js); this file only parses what goes
 * inside a figure block specifically.
 */
var fencedDiv = require('./lib/fencedDiv');

var FIG_ATTRS_PATTERN = '#fig-[\\w-]+';
// the caption may hold [text](url) links, so brackets one level deep are allowed inside the alt text
var IMAGE_RE = /^!\[((?:[^\[\]]|\[[^\]]*\])*)\]\(([^)\s]+)\)(?:\{([^}]*)\})?\n?([\s\S]*)$/;

// alt attribute: the caption as plain text (links reduced to their text, no quotes or markup)
function plainAlt(text) {
  return text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '').replace(/"/g, '&quot;');
}

hexo.extend.filter.register('before_post_render', function (data) {
  var word = data.lang === 'en' ? 'Figure' : '圖';

  var numbers = {};
  var count = 0;
  fencedDiv.findFencedDivs(data.content, FIG_ATTRS_PATTERN).forEach(function (block) {
    var id = block.attrs.replace(/^#/, '');
    count += 1;
    numbers[id] = count;
  });

  data.content = fencedDiv.replaceFencedDivs(data.content, FIG_ATTRS_PATTERN, function (rawAttrs, body) {
    var id = rawAttrs.replace(/^#/, '');
    var imageMatch = body.match(IMAGE_RE);
    if (!imageMatch) return body;

    var alt = plainAlt(imageMatch[1]);
    var src = imageMatch[2];
    var attrs = imageMatch[3];
    var extraCaption = imageMatch[4] || '';

    var extra = '';
    if (attrs) {
      var widthMatch = attrs.match(/width\s*=\s*"?([\w.%]+)"?/);
      if (widthMatch) extra += ' width="' + widthMatch[1] + '"';
    }

    var caption = extraCaption.trim() || imageMatch[1];
    var captionHtml = hexo.render.renderSync({ text: caption, engine: 'markdown' })
      .replace(/^<p>/, '')
      .replace(/<\/p>\s*$/, '')
      .trim()
      // the trailing source note moves to the next line as a whole rather than breaking inside
      .replace(/(（(?:圖片|資料)?來源[:：][\s\S]*?）|\((?:[Ii]mage|[Dd]ata|(?:[Ii]mage |[Dd]ata )?[Ss]ource):[\s\S]*?\))\s*$/,
        '<span class="fig-source">$1</span>');

    // bold "圖 1" / "Figure 1", then a plain space and the caption (no colon)
    var label = '<strong>' + word + ' ' + numbers[id] + '</strong> ';
    // chart images come as a -light/-dark pair: emit both, the stylesheet shows the one for the theme
    var imgHtml;
    // {embed height=520 perch=images/x.png}: the src is a page shown in an iframe, optionally with an
    // image lying on its top edge (purely decorative)
    if (attrs && /(^|\s)embed(\s|$)/.test(attrs)) {
      var heightMatch = attrs.match(/height\s*=\s*"?(\d+)"?/);
      var perchMatch = attrs.match(/perch\s*=\s*"?([^"\s]+)"?/);
      imgHtml = '<div class="fig-embed' + (perchMatch ? ' has-perch' : '') + '">' +
        (perchMatch ? '<img class="fig-perch" src="' + perchMatch[1] + '" alt="" aria-hidden="true">' : '') +
        '<iframe src="' + src + '" title="' + alt + '" loading="lazy" allowfullscreen' +
        (heightMatch ? ' style="height:' + heightMatch[1] + 'px"' : '') + '></iframe></div>';
    } else if (/-light\.\w+$/.test(src)) {
      var darkSrc = src.replace(/-light(\.\w+)$/, '-dark$1');
      imgHtml = '<img class="fig-light" src="' + src + '" alt="' + alt + '"' + extra + '>' +
        '<img class="fig-dark" src="' + darkSrc + '" alt="' + alt + '"' + extra + '>';
    } else {
      imgHtml = '<img src="' + src + '" alt="' + alt + '"' + extra + '>';
    }

    return '<figure id="' + id + '">' + imgHtml + '<figcaption>' + label + captionHtml + '</figcaption></figure>';
  });

  data.content = data.content.replace(/(?<![\w@])@(fig-[\w-]+)/g, function (match, id) {
    if (!numbers[id]) return match;
    return '[' + word + ' ' + numbers[id] + '](#' + id + ')';
  });

  return data;
}, 14);
