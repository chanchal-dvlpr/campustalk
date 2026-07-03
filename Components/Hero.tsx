export default function Hero() {
  return (
    <div className="max-w-2xl">

      <h1 className="text-6xl font-bold text-white leading-tight">
        Meet Students
        <br />
        From Your
        <span className="text-blue-500">
          {" "}District
        </span>
      </h1>

      <p className="mt-8 text-xl text-slate-400 leading-relaxed">
        Anonymous video chat platform for students.
        Connect with people from your district,
        college or state instantly.
      </p>

      <div className="flex flex-wrap gap-4 mt-8">

        <div className="bg-slate-900 px-4 py-3 rounded-xl text-white">
          No Signup
        </div>

        <div className="bg-slate-900 px-4 py-3 rounded-xl text-white">
          Random Matching
        </div>

        <div className="bg-slate-900 px-4 py-3 rounded-xl text-white">
          Video Chat
        </div>

        <div className="bg-slate-900 px-4 py-3 rounded-xl text-white">
          College Based
        </div>

      </div>

    </div>
  );
}