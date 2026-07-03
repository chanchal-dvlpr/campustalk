
import Hero from "@/Components/Hero";
import MatchCard from "@/Components/MatchCard";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950">

      <div className="max-w-7xl mx-auto px-6 py-12">

        <div className="mb-12">

          <h1 className="text-4xl font-bold text-blue-500">
            CampusTalk
          </h1>

        </div>

        <div className="grid lg:grid-cols-2 gap-16 items-center">

          <Hero />

          <div className="flex justify-center lg:justify-end">

            <MatchCard />

          </div>

        </div>

      </div>

    </main>
  );
}