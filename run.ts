import * as fs from "node:fs";
import {JSDOM} from "jsdom";
import {minify as minifyHtml} from 'html-minifier-terser';
import {PurgeCSS} from 'purgecss';

(async function main() {
    const table = fs.readFileSync("./table.html", "utf-8");
    const dom = new JSDOM(table);
    const document = dom.window.document;

    const foreign = (document.querySelectorAll("foreignObject"));
    for (const f of foreign) {
        const styleElems = Array.from(f.querySelectorAll('style'));
        const cssText = styleElems.map(s => s.textContent || '').join('\n');
        styleElems.forEach(s => s.remove());
        const classRegex = /\.([A-Za-z0-9_-]+)/g;
        const usedClasses = new Set<string>();
        let m: RegExpExecArray | null;
        while ((m = classRegex.exec(cssText)) !== null) {
            usedClasses.add(m[1]);
        }

        const withClass = Array.from(f.querySelectorAll('[class]'));
        for (const el of withClass) {
            const classAttr = el.getAttribute('class') || '';
            const classes = classAttr.split(/\s+/).filter(Boolean);
            const kept = classes.filter(c => usedClasses.has(c));
            if (kept.length > 0) {
                el.setAttribute('class', kept.join(' '));
            } else {
                el.removeAttribute('class');
            }
        }

        const purged = await new PurgeCSS().purge({
            content: [{raw: f.innerHTML, extension: 'html'}],
            css: [{raw: cssText}],
            safelist: Array.from(usedClasses),
            variables: true
        });
        const style = document.createElement('style');
        style.innerHTML = purged[0].css;
        f.appendChild(style);

        f.innerHTML = await minifyHtml(f.innerHTML, {
            collapseWhitespace: true,
            minifyCSS: true,
            removeComments: true
        });
    }

    fs.writeFileSync("./table.min.html", await minifyHtml(dom.serialize(), {
        collapseWhitespace: true,
        minifyCSS: true,
        removeComments: true
    }));
})();