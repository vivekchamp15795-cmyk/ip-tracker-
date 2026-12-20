// /feeds/all.xml: everything, newest first.
import { allFeed, feedResponse } from '../../lib/feeds';
export const GET = () => feedResponse(allFeed);
