// /feeds/jurisdiction/<value>.xml: one feed per jurisdiction. Every value gets a feed, even an empty one,
// so a subscribed feed address never stops working.
import { jurisdictionFeeds, feedResponse } from '../../../lib/feeds';

export function getStaticPaths() {
  return jurisdictionFeeds.map((def) => ({ params: { jurisdiction: def.path.split('/').pop()!.replace(/\.xml$/, '') }, props: { def } }));
}
export const GET = ({ props }: { props: { def: (typeof jurisdictionFeeds)[number] } }) => feedResponse(props.def);
