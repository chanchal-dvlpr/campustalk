type PrimaryButtonProps = {
  text: string;
};

export default function PrimaryButton({
  text,
}: PrimaryButtonProps) {
  return (
    <button
      className="
      w-full
      p-4
      rounded-xl
      bg-blue-600
      text-white
      font-semibold
      hover:bg-blue-700
      transition
      "
    >
      {text}
    </button>
  );
}