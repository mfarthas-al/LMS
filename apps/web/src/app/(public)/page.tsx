import { HomePage } from '@/features/home/HomePage';
import { getHomeData } from '@/features/home/data';

// Rebuilt in the background at most every 5 minutes, so visitors never wait for the API.
export const revalidate = 300;

export default async function Page() {
  const data = await getHomeData();
  return <HomePage initial={data} />;
}
