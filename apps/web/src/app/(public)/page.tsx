import { Fraunces } from 'next/font/google';
import { HomePage } from '@/features/home/HomePage';
import { getHomeData } from '@/features/home/data';

// Rebuilt in the background at most every 5 minutes, so visitors never wait for the API.
export const revalidate = 300;

// Display serif for headings (self-hosted at build time).
const display = Fraunces({ subsets: ['latin'], variable: '--font-display', display: 'swap', weight: ['500', '600'] });

export default async function Page() {
  const data = await getHomeData();
  return (
    <div className={display.variable}>
      <HomePage initial={data} />
    </div>
  );
}
