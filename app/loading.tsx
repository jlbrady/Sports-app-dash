import { HomeSkeleton } from "@/components/home/home-skeleton";

/** Shown while the home page renders: the shape of the real page, so nothing jumps. */
export default function HomeLoading() {
  return <HomeSkeleton />;
}
