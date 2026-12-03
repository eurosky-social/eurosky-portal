import { Hero } from '~/components/Hero'
import type { InertiaProps } from '~/types'
import type { Data } from '@generated/data'
import { Container } from '~/lib/container'
import { Apps } from '~/components/Apps'
import { useT } from '~/lib/i18n'
import Layout from '~/layouts/default'
import type { ReactElement } from 'react'

export default function Home({
  returning,
  sections,
}: InertiaProps<Data.Apps & { returning: boolean }>) {
  const { t } = useT()

  return (
    <>
      <Hero returning={returning} />
      <Container className="pt-8 pb-16 py-4" id="apps">
        <h2 className="text-lg text-neutral-950 dark:text-white font-bold uppercase text-center">
          {t('home.heading')}
        </h2>
        <p className="text-center text-neutral-500 dark:text-neutral-400 mb-10">
          {t('home.subheading')}
        </p>

        <Apps level={3} sections={sections} />
      </Container>
    </>
  )
}

Home.layout = (page: ReactElement<Data.SharedProps>) => <Layout bleed>{page}</Layout>
