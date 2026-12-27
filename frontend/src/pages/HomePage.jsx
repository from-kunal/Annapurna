import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';

export default function HomePage() {
  const { token } = useSelector((state) => state.auth);

  return (
    <main>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">Reduce waste. Feed more people.</span>
          <h1>Good food,<br /><em>shared better.</em></h1>
          <p>Stores can sell near-expiry food at 50% off. Hotels, restaurants, and wedding venues can donate safe, unserved event food directly to NGOs.</p>
          <div className="hero-actions">
            <Link className="button" to={token ? '/dashboard' : '/register'}>Start for free</Link>
            <a className="text-link" href="#features">Explore features <span>→</span></a>
          </div>
        </div>
        <div className="hero-visual" aria-label="Fresh meal selection">
          <div className="sun"></div>
          <div className="plate plate-back"></div>
          <div className="plate plate-main">
            <div className="plate-food">🥗</div>
          </div>
          <div className="ingredient ingredient-one">🍅</div>
          <div className="ingredient ingredient-two">🌿</div>
          <div className="ingredient ingredient-three">🥕</div>
        </div>
      </section>

      <section className="features" id="features">
        <article>
          <span className="feature-icon">01</span>
          <h3>Sell responsibly</h3>
          <p>List food with at least 2 months left at a fixed 50% customer discount.</p>
        </article>
        <article>
          <span className="feature-icon">02</span>
          <h3>Donate directly</h3>
          <p>Hotels, restaurants, and party venues can offer safe event food for NGO pickup with preparation, use-by, and storage details.</p>
        </article>
        <article>
          <span className="feature-icon">03</span>
          <h3>NGOs claim and collect</h3>
          <p>NGOs get email alerts and can claim the full donation; donors receive NGO contact details for pickup.</p>
        </article>
      </section>
    </main>
  );
}
