// The Evently ticket glyph: a tilted ticket with side notches and a star, drawn with CSS only.
export default function TicketMark({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative grid h-[1.24rem] w-[1.8rem] flex-none -rotate-12 place-items-center rounded-sm bg-[#bb9aff] [mask:radial-gradient(circle_at_left,transparent_0.2rem,#000_0.22rem)_left/51%_100%_no-repeat,radial-gradient(circle_at_right,transparent_0.2rem,#000_0.22rem)_right/51%_100%_no-repeat] after:block after:size-[0.85rem] after:bg-plum after:content-[''] after:[clip-path:polygon(50%_0%,64%_33%,100%_38%,73%_62%,81%_100%,50%_81%,19%_100%,27%_62%,0%_38%,36%_33%)] ${className}`}
    />
  );
}
