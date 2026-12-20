// /feeds/forum/<value>.xml: one feed per forum. Every value gets a feed, even an empty one,
// so a subscribed feed address never stops working.
import { forumFeeds, feedResponse } from '../../../lib/feeds';

export function getStaticPaths() {
  return forumFeeds.map((def) => ({ params: { forum: def.path.split('/').pop()!.replace(/\.xml$/, '') }, props: { def } }));
}
export const GET = ({ props }: { props: { def: (typeof forumFeeds)[number] } }) => feedResponse(props.def);
