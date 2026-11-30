import Hero from '../components/Hero'
import Collection from '../components/Collection'
import Story from '../components/Story'
import Gallery from '../components/Gallery'


export default function Home() {
  return (
    <div className="boutique-storefront">
      <Hero />
      <Collection />
      <Story />
      <Gallery />
    </div>
  )
}
