import * as lexicon from '#lexicons/index'

type Label = lexicon.com.atproto.label.defs.Label
type SelfLabels = NonNullable<lexicon.app.bsky.feed.post.Main['labels']>

/**
 * Known values in `com.atproto.label.defs#labelValue`,
 * without the `string` that allows unknown ones.
 */
type KnownLabelValue<T = lexicon.com.atproto.label.defs.LabelValue> = T extends string
  ? string extends T
    ? never
    : T
  : never

/**
 * Label values that blur things.
 */
const warnings: ReadonlySet<string> = new Set<KnownLabelValue>([
  '!hide',
  '!warn',
  'graphic-media',
  'nudity',
  'porn',
  'sexual',
])

/**
 * Check whether labels on a record ask to blur it.
 *
 * @param selfLabels
 *   Labels the author put in the record, if any.
 * @param labels
 *   Labels from labelers (such as the AppView gives), if any.
 * @returns
 *   Whether to warn.
 */
export function toWarning(
  selfLabels: SelfLabels | undefined,
  labels?: ReadonlyArray<Label> | undefined
): boolean {
  const values = new Set<string>()

  if (selfLabels && lexicon.com.atproto.label.defs.selfLabels.isTypeOf(selfLabels)) {
    for (const d of selfLabels.values) values.add(d.val)
  }

  const now = Date.now()
  for (const d of labels ?? []) {
    if (d.exp && Date.parse(d.exp) <= now) continue
    if (d.neg) values.delete(d.val)
    else values.add(d.val)
  }

  return [...values].some((value) => warnings.has(value))
}
