// Всё меню нарисовано «в разрезе»: напиток собирается из слоёв и меняется вместе с добавками.
import { SIZES, type Options } from '../shared/menu.ts';
import type { T } from './i18n.ts';

type LayerId = keyof T['layer'];
interface Layer { id: LayerId; part: number; color: string }
const C = { espresso: '#43200f', mix: '#bd8558', foam: '#fff4e2', cream: '#f2d9b4', ice: '#d8ecf7', tonic: '#eef6f1', matcha: '#7fa04a', cocoa: '#6b3a22', berry: '#f39a1f' };
const MILK = { cow: '#f6e8d3', oat: '#e6cfa6', coconut: '#ffffff' };
const SYRUP = { none: '', vanilla: '#f2cf6b', caramel: '#d0801f', hazelnut: '#94592f' };

/** Слои сверху вниз */
export function layers(id: string, o: Options): Layer[] {
  const milk = MILK[o.milk ?? 'cow'];
  const l = (i: LayerId, part: number, color = (C as Record<string, string>)[i] ?? milk): Layer => ({ id: i, part, color });
  const esp = o.shot ? 2.8 : 1.6;
  const list: Record<string, Layer[]> = {
    cappuccino: [l('foam', 3.4), l('mix', 3), l('espresso', esp)],
    latte: [l('foam', 1.3), l('mix', 1.8), l('milk', 4.6), l('espresso', esp)],
    flat: [l('foam', 1), l('mix', 4.6), l('espresso', 2.8)],
    raf: [l('foam', 1.5), l('cream', 5), l('espresso', esp)],
    espresso: [l('foam', 0.8, '#b9824d'), l('espresso', o.shot ? 5.6 : 2.8)],
    iced: [l('espresso', esp), l('mix', 1.5), l('ice', 2.2), l('milk', 3.4)],
    tonic: [l('espresso', esp), l('ice', 2.2), l('tonic', 4.4)],
    matcha: [l('foam', 1.2), l('matcha', 2.6), l('milk', 4.2)],
    cocoa: [l('foam', 2), l('cocoa', 5.4)],
    lemonade: [l('ice', 2.2), l('berry', 5)],
  };
  const out = list[id] ?? [];
  return o.syrup && o.syrup !== 'none' ? [...out, l('syrup', 1.1, SYRUP[o.syrup])] : out;
}

const SHAPE: Record<string, [w: number, h: number, cls: string]> = {
  cappuccino: [104, 74, 'cup'], flat: [92, 66, 'cup'], espresso: [58, 50, 'cup'], cocoa: [92, 80, 'cup'], raf: [76, 92, 'glass'],
  latte: [66, 108, 'glass'], iced: [66, 108, 'glass'], tonic: [66, 104, 'glass'], matcha: [72, 94, 'glass'], lemonade: [66, 108, 'glass'],
};

export function Drink({ id, options, scale = 1, labels, fill = 1 }: { id: string; options: Options; scale?: number; labels?: T; fill?: number }) {
  const [w, h, cls] = SHAPE[id];
  const k = scale * (options.size ? { s: 0.86, m: 1, l: 1.12 }[options.size] : 1);
  const list = layers(id, options);
  return (
    <div className="drink" aria-hidden="true">
      <div className={cls} style={{ width: w * k, height: h * k }}>
        <div className="liquid" style={{ height: `${fill * 100}%` }}>
          <div className="stack" style={{ height: h * k }}>
            {list.map((x) => <i key={x.id} className={x.id} style={{ flexGrow: x.part, background: x.color }} />)}
          </div>
        </div>
      </div>
      {labels && (
        <ul style={{ height: h * k }}>{list.map((x) => <li key={x.id} style={{ flexGrow: x.part }}>{labels.layer[x.id]}</li>)}</ul>
      )}
    </div>
  );
}

const spiral = Array.from({ length: 90 }, (_, i) => {
  const a = i * 0.2;
  const r = 3 + i * 0.4;
  return `${i ? 'L' : 'M'}${(60 + Math.cos(a) * r).toFixed(1)} ${(52 + Math.sin(a) * r * 0.92).toFixed(1)}`;
}).join('');
const FOOD: Record<string, React.ReactNode> = {
  cheesecake: <><path d="M14 74h92v10a5 5 0 01-5 5H19a5 5 0 01-5-5z" fill="#b9793f" /><path d="M14 36h92v38H14z" fill="#fff0cd" /><path d="M14 26a7 7 0 017-7h78a7 7 0 017 7v12H14z" fill="#b3203f" /><path d="M26 38v9a4 4 0 008 0v-9M66 38v15a4 4 0 008 0V38M88 38v6a4 4 0 008 0v-6" fill="#b3203f" /><circle cx="52" cy="16" r="9" fill="#d13a57" /><path d="M54 8c2-5 7-7 12-6" stroke="#4d6b2c" strokeWidth="2.5" fill="none" strokeLinecap="round" /></>,
  roll: <><circle cx="60" cy="52" r="42" fill="#d99a54" /><path d={spiral} fill="none" stroke="#7a401b" strokeWidth="5" strokeLinecap="round" /><path d="M26 36c10-20 40-30 62-12 6 6-2 10-9 7-8 13-15 4-22 1-7 12-15 6-17 1-6 9-17 10-14 3z" fill="#fff6e6" /></>,
  brownie: <><path d="M14 40h92v40a7 7 0 01-7 7H21a7 7 0 01-7-7z" fill="#54290f" /><path d="M12 28a8 8 0 018-8h80a8 8 0 018 8v13H12z" fill="#7a4220" /><path d="M20 41l9-6 11 6 13-7 12 7 10-6 14 6z" fill="#54290f" /><g fill="#d7a669"><ellipse cx="36" cy="60" rx="7" ry="4.5" transform="rotate(-20 36 60)" /><ellipse cx="66" cy="70" rx="7" ry="4.5" /><ellipse cx="86" cy="55" rx="6" ry="4" transform="rotate(25 86 55)" /></g></>,
  cookie: <><circle cx="60" cy="52" r="41" fill="#d79a55" /><circle cx="60" cy="50" r="37" fill="#e4ae6b" /><g fill="#46230f"><rect x="38" y="30" width="14" height="11" rx="3" transform="rotate(-14 45 35)" /><rect x="66" y="26" width="11" height="10" rx="3" transform="rotate(20 71 31)" /><rect x="58" y="48" width="15" height="12" rx="3" transform="rotate(8 65 54)" /><rect x="33" y="56" width="11" height="10" rx="3" transform="rotate(30 38 61)" /><rect x="78" y="54" width="11" height="11" rx="3" transform="rotate(-24 83 59)" /><rect x="53" y="72" width="11" height="9" rx="3" /></g></>,
  sandwich: <><path d="M12 38C12 20 32 12 60 12s48 8 48 26z" fill="#c98842" /><g fill="#f5ddb0"><ellipse cx="44" cy="23" rx="3.5" ry="2" /><ellipse cx="62" cy="19" rx="3.5" ry="2" /><ellipse cx="79" cy="25" rx="3.5" ry="2" /></g><path d="M8 42c7-6 11 4 18 0s11 4 18 0 11 4 18 0 11 4 18 0 11 4 18 0 10 0 14 2v6H8z" fill="#6fa23a" /><path d="M14 50h92v9H14z" fill="#d8402f" /><path d="M10 59h100l-14 11-12-8-16 10-14-10z" fill="#ffc83d" /><path d="M12 70h96v8a11 11 0 01-11 11H23a11 11 0 01-11-11z" fill="#dba05c" /></>,
};
export const isFood = (id: string) => id in FOOD;

export function Art({ id, options, scale = 1, labels, fill }: { id: string; options: Options; scale?: number; labels?: T; fill?: number }) {
  return isFood(id)
    ? <svg className="food" viewBox="0 0 120 96" style={{ width: 104 * scale }} aria-hidden="true">{FOOD[id]}</svg>
    : <Drink id={id} options={options} scale={scale} labels={labels} fill={fill} />;
}
export const mlOf = (o: Options) => (o.size ? SIZES[o.size].ml : 0);
