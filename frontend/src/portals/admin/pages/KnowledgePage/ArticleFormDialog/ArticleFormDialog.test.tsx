import { describe, expect, it } from 'vitest'
import { toArticleInput } from './ArticleFormDialog'

describe('ArticleFormDialog mapping', () => {
  it('maps an empty clinic to global and species to a lowercase list or null', () => {
    expect(
      toArticleInput({ clinicId: '', title: ' T ', body: ' b ', species: ' Dog, CAT ', published: true }),
    ).toEqual({ clinicId: null, title: 'T', body: 'b', species: ['dog', 'cat'], published: true })
    expect(
      toArticleInput({ clinicId: 'c1', title: 'T', body: 'b', species: '', published: false }).species,
    ).toBeNull()
  })
})
