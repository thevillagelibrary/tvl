import { Link, useRevalidator } from 'react-router-dom';

// Shown in place of a page whose data could not be loaded or displayed
export default function ErrorPage() {
  const { revalidate, state } = useRevalidator();
  const isLoading = state === 'loading';

  return (
    <section id='error-page' role='alert'>
      <h2>Sorry, we could not load this page.</h2>
      <p>Please check your internet connection and try again.</p>
      <p>
        <button type='button' onClick={revalidate} disabled={isLoading}>
          {isLoading ? 'Trying…' : 'Try again'}
        </button>
      </p>
      <p>
        <Link to='/'>Home</Link>
      </p>
    </section>
  );
}
