export const muscleNames = {
  chest: '胸肌', shoulders: '肩部', biceps: '肱二头肌', triceps: '肱三头肌', forearm: '前臂',
  abs: '腹肌', obliques: '腹斜肌', traps: '斜方肌', upperBack: '上背', lats: '背阔肌',
  lowerBack: '下背', glutes: '臀肌', quads: '大腿前侧', hamstrings: '大腿后侧',
  adductors: '大腿内侧', abductors: '髋外侧', calves: '小腿',
} as const;

export type Muscle = keyof typeof muscleNames;

type Patch = [Muscle, string];

const front: Patch[] = [
  ['shoulders', 'M65 59 Q52 60 44 70 Q39 79 39 91 Q47 94 54 87 Q59 77 65 59Z'],
  ['chest', 'M65 61 Q73 59 78 65 L78 94 Q64 100 55 89 Q60 78 65 61Z'],
  ['biceps', 'M54 91 Q46 98 39 95 L33 116 Q31 126 36 131 Q47 124 50 114 Q54 103 54 91Z'],
  ['forearm', 'M35 135 Q32 133 30 137 Q22 150 18 174 L21 180 Q32 168 37 154 Q41 143 40 132Z'],
  ['obliques', 'M55 95 Q61 101 66 102 Q63 123 69 148 L60 145 Q52 134 53 112Z'],
  ['abs', 'M70 101 Q74 100 78 98 L78 159 Q71 157 69 147 Q65 128 70 101Z'],
  ['abductors', 'M60 149 L68 156 Q65 168 57 179 L57 166Z'],
  ['quads', 'M68 159 Q74 164 77 164 Q75 187 67 205 L62 230 Q53 226 54 208 Q53 177 68 159Z'],
  ['adductors', 'M78 170 Q79 191 73 214 Q71 223 67 228 L71 204Z'],
  ['calves', 'M58 241 Q62 237 65 241 Q66 266 60 295 L56 300 Q50 285 51 270 Q51 254 58 241Z'],
];

const back: Patch[] = [
  ['traps', 'M74 43 Q76 52 79 54 L78 110 Q67 89 62 66 Q65 60 71 56Z'],
  ['shoulders', 'M62 62 Q48 61 42 73 Q39 80 39 90 Q49 93 56 87 Q60 81 63 74Z'],
  ['upperBack', 'M64 74 Q68 91 77 108 Q73 114 63 112 Q55 110 55 98 Q58 91 64 74Z'],
  ['lats', 'M54 102 Q55 115 65 117 Q70 117 75 114 L65 139 Q58 140 55 134 Q53 118 54 102Z'],
  ['triceps', 'M39 94 Q46 96 53 91 Q53 102 48 115 Q43 127 36 131 Q30 123 34 112Z'],
  ['forearm', 'M34 135 Q30 137 25 150 L18 176 L21 180 Q32 167 38 151 L40 133Z'],
  ['lowerBack', 'M77 117 L78 155 L71 155 Q65 150 65 144 Q70 130 77 117Z'],
  ['glutes', 'M63 145 Q68 155 77 159 L78 170 Q72 182 60 178 Q54 173 59 155Z'],
  ['hamstrings', 'M58 178 Q66 186 77 175 Q77 207 69 227 L65 235 Q56 228 55 209 Q53 194 58 178Z'],
  ['calves', 'M63 241 Q71 249 68 268 Q66 289 60 299 L56 301 Q54 287 51 275 Q49 257 57 245Z'],
];

const silhouette = 'M80 9 C66 9 64 20 64 27 Q60 31 66 37 L70 46 L69 52 Q65 57 52 60 Q39 64 36 82 L33 100 Q28 114 30 128 Q23 138 20 154 L14 174 L7 181 Q2 185 7 188 L12 187 L9 196 Q8 201 13 201 L21 192 Q25 186 25 178 Q38 159 43 142 L44 133 Q53 120 53 109 L54 126 Q55 140 57 145 Q53 155 53 169 Q47 194 52 215 L55 234 Q54 243 51 251 Q45 268 50 288 L54 302 Q52 308 48 312 L41 318 Q39 322 45 324 L56 324 Q63 323 63 317 L64 306 Q65 295 69 281 Q74 262 70 245 Q70 239 72 232 Q80 211 80 183 Q80 211 88 232 Q90 239 90 245 Q86 262 91 281 Q95 295 96 306 L97 317 Q97 323 104 324 L115 324 Q121 322 119 318 L112 312 Q108 308 106 302 L110 288 Q115 268 109 251 Q106 243 105 234 L108 215 Q113 194 107 169 Q107 155 103 145 Q105 140 106 126 L107 109 Q107 120 116 133 L117 142 Q122 159 135 178 Q135 186 139 192 L147 201 Q152 201 151 196 L148 187 L153 188 Q158 185 153 181 L146 174 L140 154 Q137 138 130 128 Q132 114 127 100 L124 82 Q121 64 108 60 Q95 57 91 52 L90 46 L94 37 Q100 31 96 27 C96 20 94 9 80 9Z';

export function MuscleMap({ selected, onToggle }: { selected: Muscle[]; onToggle: (muscle: Muscle) => void }) {
  return <div className="anatomy-stage" aria-label="肌肉示意图">
    {([['正面', front], ['背面', back]] as const).map(([label, patches]) => (
      <figure key={label}>
        <svg viewBox="0 0 160 333" aria-label={label + '肌肉图'}>
          <path className="anatomy-outline" d={silhouette} />
          {patches.map(([id, path]) => (
            <g key={id} className="anatomy-muscle" role="button" tabIndex={0}
              aria-label={label + ' ' + muscleNames[id]} aria-pressed={selected.includes(id)}
              data-muscle={id} onClick={() => onToggle(id)}
              onKeyDown={event => {
                if (event.key !== ' ' && event.key !== 'Enter') return;
                event.preventDefault();
                onToggle(id);
              }}>
              <title>{muscleNames[id]}</title>
              <path d={path} />
              <path d={path} transform="translate(160 0) scale(-1 1)" />
            </g>
          ))}
        </svg>
        <figcaption>{label}</figcaption>
      </figure>
    ))}
  </div>;
}
