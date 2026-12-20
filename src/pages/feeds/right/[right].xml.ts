// /feeds/right/<value>.xml: one feed per right. Every value gets a feed, even an empty one,
// so a subscribed feed address never stops working.
import { rightFeeds, feedResponse } from '../../../lib/feeds';

export function getStaticPaths() {
  return rightFeeds.map((def) => ({ params: { right: def.path.split('/').pop()!.replace(/\.xml$/, '') }, props: { def } }));
}
export const GET = ({ props }: { props: { def: (typeof rightFeeds)[number] } }) => feedResponse(props.def);
