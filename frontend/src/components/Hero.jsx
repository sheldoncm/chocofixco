// FF01: JSX and reusable React components.
// LO3: Component composition.
// Original Module 8 design retained during migration.

export default function Hero() {
  return (
<section className="boutique-hero">

        <div className="boutique-hero-copy">
            <div className="boutique-kicker">
                <span className="kicker-line"></span>
                ARTISANAL CHOCOLATES
            </div>

            <h1>
                Handcrafted.<br />
                <em>Made to order.</em>
            </h1>

            <p>
                Discover our collection of artisanal chocolates,
                freshly crafted for you and thoughtfully
                made for every occasion.
            </p>

            <div className="boutique-hero-actions">
                <a href="#collection" className="boutique-button">
                    Explore Our Chocolates
                    <span aria-hidden="true">↗</span>
                </a>
            </div>

            <div className="boutique-hero-footnote">
                FRESHLY MADE · TWO DAYS' ADVANCE NOTICE
            </div>
        </div>

        <div className="boutique-hero-photo">
            <img
                src="/images/chocofixco-new/Choc1.3.jpeg"
                alt="Beautifully presented ChocoFixCo chocolates" />


        </div>

    </section>
  )
}
