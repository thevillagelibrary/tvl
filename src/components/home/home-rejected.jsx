//Changes recommended by Claude but rejected by TVL President 12/30/26
import { Link, useLoaderData } from 'react-router-dom';
import UpcomingEventsLinks from '@/components/home/upcomingeventslinks';
import { PageBodyNoSideMenu } from '@/components/common';
import { getFutureEvents } from '@/components';

export default function Home() {
  const data = useLoaderData();
  const hoursData = data.valueRanges[0];
  const hours = hoursData.values[2][1];
  const upcomingEventsData = data.valueRanges[1];
  const events = upcomingEventsData.values;
  const futureEvents = getFutureEvents(events);

  return (
    <>
      <PageBodyNoSideMenu name={'Home'}>
        <section id='home' className='vstack'>
          <h2>Hours</h2>
          <small>{hours}</small>
          <div className='divider full'></div>
          <h2>Search the Catalog</h2>
          {/* The catalog needs all four parameters; without them it opens its home page */}
          <form
            id='catalog-search'
            role='search'
            action='https://thevillagelibrary.library.site/searchlist'>
            <input type='hidden' name='type' value='Basic' />
            <input type='hidden' name='searchin' value='Keyword' />
            <input type='hidden' name='exact' value='false' />
            <input
              type='search'
              name='keyword'
              aria-label='Search the catalog'
              placeholder='Title, author or subject'
              required
            />
            <button type='submit'>Search</button>
          </form>
          <div className='divider full'></div>
          <h2>Membership</h2>
          <p>Open to anyone. Just $20 a year per family.</p>
          <Link className='membership-link' to='/about/membership'>
            Become a Member
          </Link>
          <a className='membership-link' href='/donate#gift-cards'>
            Membership Gift Cards
          </a>
          <div className='divider full'></div>
          <h2>Quick Links</h2>
          <section>
            <article>
              <a href='https://thevillagelibrary.library.site'>
                Online Catalog
              </a>
              <Link to='/newarrivals'>New Arrivals</Link>
              <Link to='/newsevents/literaryprizes'>Literary Prizes</Link>
              <a
                href='https://thevillagelibrary.org/album/album.html'>
                Photo Album
              </a>
            </article>
            <article>
              <Link to='/donate'>Donate</Link>
              <Link to='/donate/recentdonors'>Recent Donors</Link>
              <Link to='/donate/supporters'>Our Supporters</Link>
              <Link to='/about/bookdonations'>Book Donations</Link>
            </article>
          </section>
          <br />
          <article>
            <UpcomingEventsLinks futureEvents={futureEvents} />
          </article>
        </section>
      </PageBodyNoSideMenu>
    </>
  );
}
