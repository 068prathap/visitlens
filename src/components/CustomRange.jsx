'use client';

import { useEffect, useRef, useState } from 'react';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function rangeLabel(start, end, today) {
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = end.split('-').map(Number);
  const year = ey !== +today.slice(0, 4) ? ` ${ey}` : '';
  if (start === end) return `${sd} ${MONTHS[sm - 1]}${year}`;
  if (sy === ey && sm === em) return `${sd}–${ed} ${MONTHS[em - 1]}${year}`;
  if (sy === ey) return `${sd} ${MONTHS[sm - 1]} – ${ed} ${MONTHS[em - 1]}${year}`;
  return `${sd} ${MONTHS[sm - 1]} ${sy} – ${ed} ${MONTHS[em - 1]} ${ey}`;
}

export default function CustomRange({ active, start, end, today }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const pop = useRef(null);

  useEffect(() => {
    if (!open) return;
    const r = pop.current.getBoundingClientRect();
    const over = r.right - (document.documentElement.clientWidth - 16);
    if (over > 0) pop.current.style.left = `${-over}px`;
    const onClick = (e) => !box.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="customRange" ref={box}>
      <button type="button" aria-current={active ? 'true' : undefined} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {active ? rangeLabel(start, end, today) : 'Custom'}
      </button>
      {open && (
        <form className="rangePop card" method="get" ref={pop}>
          <label>
            From
            <input type="date" name="from" defaultValue={start} max={today} required />
          </label>
          <label>
            To
            <input type="date" name="to" defaultValue={end} max={today} required />
          </label>
          <button className="btn primary" type="submit">Apply</button>
        </form>
      )}
    </div>
  );
}
