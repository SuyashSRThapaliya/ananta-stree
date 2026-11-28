import { describe, expect, it } from "vitest";
import { convertWordPressHtml, excerpt, stripJunkBlocks } from "@/lib/wp-import/convert";

const sample = `<!-- wp:paragraph --><p>Most of us learn how to <strong><mark style="background-color:rgba(0, 0, 0, 0);color:#1a7a89" class="has-inline-color">love others</mark></strong> first.</p><!-- /wp:paragraph -->
<!-- wp:image {"id":1} --><figure class="wp-block-image"><img src="https://x.files.wordpress.com/a.jpg?w=768" alt="A bowl" /><figcaption>Lunch</figcaption></figure><!-- /wp:image -->
<!-- wp:jetpack/tiled-gallery --><div class="wp-block-jetpack-tiled-gallery"><figure><img data-url="https://x/b.jpg?w=768" src="https://x/b.jpg" /></figure><figure><img src="https://x/c.jpg" /></figure><figure><img src="https://x/d.jpg" /></figure></div><!-- /wp:jetpack/tiled-gallery -->
<!-- wp:cover --><div class="wp-block-cover"><img class="wp-block-cover__image-background" src="https://x/e.jpg?w=1024" /><div class="wp-block-cover__inner-container"><!-- wp:paragraph --><p>Rest and rebuild</p><!-- /wp:paragraph --></div></div><!-- /wp:cover -->
<!-- wp:quote --><blockquote class="wp-block-quote"><!-- wp:paragraph --><p><em>Self love is an art.</em></p><!-- /wp:paragraph --></blockquote><!-- /wp:quote -->
<!-- wp:heading {"level":3} --><h3>Pillars</h3><!-- /wp:heading -->
<!-- wp:comments --><div class="wp-block-comments"><!-- wp:comments-title /--><!-- wp:comment-template --><p>COMMENT JUNK</p><!-- /wp:comment-template --></div><!-- /wp:comments -->
<!-- wp:site-title /--><!-- wp:navigation {"ref":4} /--><!-- wp:jetpack/sharing-buttons --><ul><li>Share JUNK</li></ul><!-- /wp:jetpack/sharing-buttons -->`;

describe("WordPress import", () => {
  const r = convertWordPressHtml(sample);
  const json = JSON.stringify(r.doc);
  it("removes theme junk (comments, sharing, site title)", () => {
    expect(json).not.toContain("JUNK");
    expect(stripJunkBlocks(sample)).not.toContain("wp-block-comments");
  });
  it("keeps formatting and her teal color", () => {
    expect(json).toContain('"bold"');
    expect(json).toContain("#1a7a89");
    expect(r.doc.content![0].type).toBe("paragraph");
  });
  it("turns images, galleries and covers into figures and galleries", () => {
    const types = r.doc.content!.map((n) => n.type);
    expect(types).toEqual(["paragraph", "figure", "gallery", "figure", "blockquote", "heading"]);
    expect(r.images).toHaveLength(5);
    expect(r.images[0]).toBe("https://x.files.wordpress.com/a.jpg?w=2048");
    expect(json).toContain("Rest and rebuild");
    expect(json).toContain('"caption":"Lunch"');
  });
  it("makes a short description", () => {
    expect(r.firstParagraph).toBe("Most of us learn how to love others first.");
    expect(excerpt("a ".repeat(200)).length).toBeLessThanOrEqual(181);
  });
});
