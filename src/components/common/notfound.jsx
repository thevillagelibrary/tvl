import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <section id='not-found'>
      <h2>Sorry, we could not find that page.</h2>
      <p>The address may be mistyped, or the page may have moved.</p>
      <p>
        <Link to='/'>Home</Link>
      </p>
    </section>
  );
}
