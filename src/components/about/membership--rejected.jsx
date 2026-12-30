//Changes recommended by Claude but rejected by TVL President 12/30/26
import { Link } from "react-router-dom";
import { PageBodySideMenu } from "@/components/common";

export default function Membership() {
  return (
    <PageBodySideMenu name={"Membership"}>
      <p>
        Membership in The Village Library is open to anyone. It will cost only
        $20 for a family to join. After that, the annual dues are only $20 per
        year per family. This fee will give you full privileges to borrow any of
        our 24,000 books for 3 weeks without charge. You don&apos;t need to be a
        member to purchase any of our thousands of used books.
      </p>
      <h2>How to Join</h2>
      <p>
        Visit the library during open hours and tell the volunteer at the front
        desk that you would like to become a member. You will fill out a form
        and pay the $20 fee by cash or check. You don&apos;t need to bring
        anything else.
      </p>
      <p>
        We are at 1 Skidaway Village Square, Savannah, GA 31411, and our current
        hours are on the <Link to="/">home page</Link>.
      </p>
      <p>
        Questions? Call <a href="tel:+19125981183">(912) 598-1183</a> or
        email{" "}
        <a href="mailto:info@thevillagelibrary.org">
          info@thevillagelibrary.org
        </a>
        .
      </p>
      <h2>Rentals and Volunteering</h2>
      <p>
        We have a special rate for our latest best-selling books. Our most
        current books are available as &quot;RENTALS&quot;. These books are in
        a special area billed at $.30 per day. These special charges are imposed
        to encourage people to return these high demand items sooner so that
        more patrons can have access to them.
      </p>
      <p>
        We have no paid employees. The library is managed and staffed by
        volunteers. Volunteers are always needed at the Village Library. If you
        have an interest in helping others, we encourage you to apply to become
        a library volunteer. Some of our volunteers have been active for more
        than 20 years. To be a volunteer, you don’t need library skills, but you
        will need to be able to enter data into a computer. Almost anyone who
        can create email can learn our system.
      </p>
    </PageBodySideMenu>
  );
}
