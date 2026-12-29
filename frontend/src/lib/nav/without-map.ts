import { stripSearchParams } from '@tanstack/react-router'
import type { PageSearch } from './page-search'

export const withoutMap = { middlewares: [stripSearchParams<PageSearch>(['map'])] }
