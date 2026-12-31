import { useLoaderData, useLocation, useNavigate } from "react-router-dom";
import { MdArrowBack as Close } from "react-icons/md";
import { v4 as uuidv4 } from "uuid";
import { getFutureEvents } from "@/components";
import SpringBookSale from "@/assets/images/posters/SpringBookSale.jpg";
import StoryTime from "@/assets/images/posters/StoryTime.jpg"

const posters = [
  {
    name: "SpringBookSale",
    src: SpringBookSale,  
  },
  {
    name: "StoryTime",
    src: StoryTime,
  }
]
export default function UpcomingEvents() {
  const navigate = useNavigate();
  const { key } = useLocation();
  const data = useLoaderData();
  const futureEvents = getFutureEvents(data.values ?? []);
  const futureEventCount = futureEvents.length;
  
  // Helper function to parse bold, italic, and underline text
  const parseText = (text) => {
  if (!text) return text;
  
  // Split by *** (underline), ** (bold), and * (italic)
  const parts = text.split(/(\*\*\*.*?\*\*\*|\*\*.*?\*\*|\*.*?\*)/g);
  
  return parts.map((part, index) => {
    if (part.startsWith('***') && part.endsWith('***')) {
      return <u key={index}>{part.slice(3, -3)}</u>;
    } else if (part.startsWith('**') && part.endsWith('**')) {
      return <b key={index}>{part.slice(2, -2)}</b>;
    } else if (part.startsWith('*') && part.endsWith('*')) {
      return <i key={index}>{part.slice(1, -1)}</i>;
    }
    return part;
  });
  };

  const eventsToDisplay = futureEvents.map((event, index) => {
    let poster;
    let altText = event[3] + " Poster";
    if (event[6]) {
      poster = posters.find((item) => item.name === event[6].trim());
    }
    return (
      <article key={uuidv4()}>
        <h2>{event[3]}</h2>
        {poster && <img className="poster" alt={altText} src={poster.src} />}
        <p>
          <b>{event[5] || event[1]}:</b> {event[2]?.split('\n')[0]}<br/>{parseText(event[4])}
        </p>
        {index < futureEventCount - 1 ? (
          <div className="divider side-menu"></div>
        ) : (
          ""
        )}
      </article>
    );
  });

  const EventDisplay = () => <>{eventsToDisplay}</>;

  function handleClick(event) {
    event.preventDefault();
    // key is "default" when this is the first page visited, so there is no page to go back to
    if (key === "default") navigate("/");
    else navigate(-1);
  }

  return (
    <section id="upcomingeventslist">
      <button id="close">
        <Close size={50} onClick={handleClick} />
      </button>
      {futureEventCount > 0 ? (
        <EventDisplay key={uuidv4()} />
      ) : (
        <p key={uuidv4()}>There are no upcoming events.</p>
      )}
    </section>
  );
}
