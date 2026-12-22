import { Header, Icon, OpenLink } from "./Interface";
import { Lounge, ToolArt } from "./Artwork";
import styles from "./home.module.css";
import Link from "next/link";
import { demoProject, encodeProject } from "@decor/scene";

/** The demo design has random ids inside; cache it so the page prerenders once. */
async function demoLink() {
  "use cache";
  return `/view#${encodeProject(demoProject())}`;
}

export default async function Home() {
  const demo = await demoLink();
  return (
    <>
      <Header page="home" />
      <main className={"wrap " + styles.home}>
        <section className={styles.hero}>
          <div className={styles.intro}>
            <h1>
              See your space <br />
              <span>in 3D.</span>
            </h1>
            <p>Walk through a shared room, check furniture sizes and pin comments for your designer.</p>
            <div className={styles.actions}>
              <Link className="btn cream" href={demo}>
                <Icon name="cube" size={21} />
                View demo room
              </Link>
              <OpenLink />
            </div>
          </div>
          <Lounge />
        </section>
        <section aria-labelledby="tools">
          <h2 id="tools">Photo tools</h2>
          <div className={styles.cards}>
            <Link className={styles.tool} href="/photo?tool=surfaces">
              <div>
                <ToolArt />
              </div>
              <div>
                <h3>Identify room surfaces</h3>
                <p>Highlight walls, floors and furniture in a room photo.</p>
              </div>
              <span>
                <Icon name="arrow" />
              </span>
            </Link>
            <Link className={styles.tool} href="/photo?tool=model">
              <div>
                <ToolArt model />
              </div>
              <div>
                <h3>Generate a 3D model</h3>
                <p>Turn a furniture photo into a textured 3D model.</p>
              </div>
              <span>
                <Icon name="arrow" />
              </span>
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
