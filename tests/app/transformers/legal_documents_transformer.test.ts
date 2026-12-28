import assert from 'node:assert/strict'
import test from 'node:test'
import type { Root } from 'hast'
import { h } from 'hastscript'
import { DateTime } from 'luxon'
import LegalDocumentsTransformer from '#transformers/legal_documents_transformer'

test('LegalDocumentsTransformer', function () {
  test('should use the trees of documents', function () {
    const privacy: Root = h(undefined, [])
    const terms: Root = h(undefined, 'b')
    const effectiveAt = DateTime.fromMillis(0)
    const result = new LegalDocumentsTransformer({
      privacy: { effectiveAt, tree: privacy },
      terms: { effectiveAt, tree: terms },
    }).toObject()

    assert.deepEqual(result, { privacy, terms })
  })
})
