// FF01: JSX and reusable React components.
// LO3: Component composition.
// Original Module 8 design retained during migration.

export default function Story() {
  return (
<section id="our-story" className="boutique-story">

        <div className="boutique-story-image">
            <img
                src="/images/chocofixco-new/choc_bar.jpeg"
                alt="Chocolate bar presented with beautiful toppings"
                loading="lazy" />
        </div>

        <div className="boutique-story-content">
            <p className="boutique-label">OUR PHILOSOPHY</p>

            <h2>
                Thoughtfully crafted.<br />
                <em>Beautifully shared.</em>
            </h2>

            <p>
                We believe the finest moments deserve something
                thoughtfully made. Every ChocoFixCo order
                is prepared fresh, bringing a personal touch
                to gifting, celebrations and everyday indulgence.
            </p>

            <a href="#collection" className="boutique-text-link">
                Discover the collection
                <span aria-hidden="true">↗</span>
            </a>
        </div>

    </section>
  )
}
