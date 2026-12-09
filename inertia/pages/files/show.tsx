import { Head, router } from '@inertiajs/react'
import { useState } from 'react'
import type { GetStorageResult, StorageBlobRow } from '#services/storage_service'
import type { Jsonify } from '#shared/json'
import { urlFor } from '~/client'
import { PageHeader } from '~/components/PageHeader'
import { Button } from '~/lib/button'
import { useT } from '~/lib/i18n'
import { Text } from '~/lib/text'
import type { InertiaProps } from '~/types'
import BlobItem from './BlobItem'

/**
 * Properties added by the controller.
 */
interface FilesPageExtraProperties {
  /**
   * User DID.
   */
  did: string
}

/**
 * Properties.
 */
type FilesPageProperties = Jsonify<FilesPageExtraProperties & GetStorageResult>

/**
 * Render the files page.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export default function FilesPage(properties: InertiaProps<FilesPageProperties>) {
  const { did, state } = properties
  const { t, tPlain } = useT()

  // This page should only be used for signed in users.
  if (!did) {
    throw new Error('Missing required properties')
  }

  return (
    <>
      <Head title={tPlain('sidebar.files')} />
      <div className="space-y-6">
        <PageHeader description={t('files.subtitle')} title={t('sidebar.files')} />

        {/* Where the list goes; always rendered, so changes are announced. */}
        <Text aria-live="polite" className="text-center empty:hidden" role="status">
          {state === 'failed' ? t('files.failed') : undefined}
        </Text>
        {state === 'ready' ? (
          <FilesBrowser
            blobs={properties.blobs}
            did={did}
            next={properties.next}
            pds={properties.pds}
          />
        ) : undefined}
      </div>
    </>
  )
}

/**
 * Render the file browser.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
function FilesBrowser(properties: {
  blobs: ReadonlyArray<StorageBlobRow>
  did: string
  next: string | null
  pds: string
}): React.ReactNode {
  const { blobs, did, next, pds } = properties
  const { t, tPlain } = useT()
  const [error, setError] = useState<string | undefined>()
  const [loading, setLoading] = useState<boolean>(false)

  if (blobs.length === 0) {
    return <Text className="text-center">{t('files.empty')}</Text>
  }

  return (
    <>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 xl:grid-cols-4">
        {blobs.map(function (blob) {
          return <BlobItem blob={blob} did={did} key={blob.cid} pds={pds} />
        })}
      </ul>

      {next ? (
        <div className="flex flex-col items-center gap-3">
          <Button disabled={loading} onClick={loadMore} outline>
            {t('files.loadMore')}
          </Button>
        </div>
      ) : undefined}
      <div role="alert">
        {error ? (
          <p className="text-base/6 text-red-600 sm:text-sm/6 dark:text-red-400">{error}</p>
        ) : undefined}
      </div>
    </>
  )

  function loadMore(): undefined {
    if (!next) return
    router.get(
      urlFor('files.show'),
      { after: next },
      {
        onError() {
          setError(tPlain('files.loadError'))
        },
        onFinish() {
          setLoading(false)
          router.replace({ preserveScroll: true, preserveState: true })
        },
        onStart() {
          setLoading(true)
        },
        onSuccess() {
          setError(undefined)
        },
        only: ['blobs', 'next'],
        preserveScroll: true,
        preserveState: true,
        preserveUrl: true,
      }
    )
  }
}
