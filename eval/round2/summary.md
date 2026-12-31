# Round 2 — old vs new grading

Generated: 2026-12-30T08:23:12.818Z  
Model: `gemini-3.5-flash-lite`

All results are simulated. Same frozen transcript per case for old and new rules.

## Verdict matches

| Style | Old matches | New matches | Total |
|---|---:|---:|---:|
| strong | 5/5 | 5/5 | 5 |
| memorized | 1/5 | 4/5 | 5 |
| short | 5/5 | 5/5 | 5 |
| **Total** | **11/15** | **14/15** | **15** |

## Per-case results

| Case | Style | Expected | Old verdict | Old score | Old match | New verdict | New raw | New score | Cap | New match |
|---|---|---|---|---:|---|---|---:|---:|---|---|
| search-rotated__strong | strong | understood | understood | 100% | true | understood | 100% | 100% | false | true |
| search-rotated__memorized | memorized | memorized | partially_understood | 68% | false | memorized | 47% | 47% | false | true |
| search-rotated__short | short | understood | understood | 100% | true | understood | 100% | 100% | false | true |
| linked-list-cycle__strong | strong | understood | understood | 85% | true | understood | 100% | 100% | false | true |
| linked-list-cycle__memorized | memorized | memorized | memorized | 46% | true | memorized | 53% | 49% | true | true |
| linked-list-cycle__short | short | understood | understood | 100% | true | understood | 100% | 100% | false | true |
| lca-bst__strong | strong | understood | understood | 100% | true | understood | 100% | 100% | false | true |
| lca-bst__memorized | memorized | memorized | partially_understood | 53% | false | memorized | 53% | 49% | true | true |
| lca-bst__short | short | understood | understood | 100% | true | understood | 100% | 100% | false | true |
| kth-largest__strong | strong | understood | understood | 100% | true | understood | 100% | 100% | false | true |
| kth-largest__memorized | memorized | memorized | partially_understood | 74% | false | partially_understood | 74% | 74% | false | false |
| kth-largest__short | short | understood | understood | 100% | true | understood | 100% | 100% | false | true |
| subsets__strong | strong | understood | understood | 100% | true | understood | 100% | 100% | false | true |
| subsets__memorized | memorized | memorized | partially_understood | 72% | false | memorized | 50% | 49% | true | true |
| subsets__short | short | understood | understood | 100% | true | understood | 100% | 100% | false | true |

## Dimension scores

### search-rotated__strong

Expected: `understood` · Follow-ups asked: 0

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 2 | 2 |
| edge_cases | 2 | 2 |
| why_this_approach | 2 | 2 |
| code_explanation | 2 | 2 |
| pattern_recognition | 2 | 2 |
| time_space_complexity | 2 | 2 |
| dry_run | — | — |

### search-rotated__memorized

Expected: `memorized` · Follow-ups asked: 3

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 0 | 0 |
| edge_cases | 2 | 2 |
| why_this_approach | 2 | 1 |
| code_explanation | 2 | 1 |
| pattern_recognition | 1 | 1 |
| time_space_complexity | 1 | 0 |
| dry_run | — | — |

### search-rotated__short

Expected: `understood` · Follow-ups asked: 1

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 2 | 2 |
| edge_cases | 2 | 2 |
| why_this_approach | 2 | 2 |
| code_explanation | 2 | 2 |
| pattern_recognition | 2 | 2 |
| time_space_complexity | 2 | 2 |
| dry_run | — | 2 |

### linked-list-cycle__strong

Expected: `understood` · Follow-ups asked: 0

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 1 | 2 |
| edge_cases | 2 | 2 |
| why_this_approach | 2 | 2 |
| code_explanation | 2 | 2 |
| pattern_recognition | 2 | 2 |
| time_space_complexity | 1 | 2 |
| dry_run | — | — |

### linked-list-cycle__memorized

Expected: `memorized` · Follow-ups asked: 4

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 0 | 0 |
| edge_cases | 1 | 1 |
| why_this_approach | 2 | 2 |
| code_explanation | 1 | 1 |
| pattern_recognition | — | 2 |
| time_space_complexity | — | 1 |
| dry_run | — | — |

### linked-list-cycle__short

Expected: `understood` · Follow-ups asked: 0

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 2 | 2 |
| edge_cases | 2 | 2 |
| why_this_approach | 2 | 2 |
| code_explanation | 2 | 2 |
| pattern_recognition | — | — |
| time_space_complexity | — | — |
| dry_run | — | — |

### lca-bst__strong

Expected: `understood` · Follow-ups asked: 0

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 2 | 2 |
| edge_cases | 2 | 2 |
| why_this_approach | 2 | 2 |
| code_explanation | 2 | 2 |
| pattern_recognition | 2 | 2 |
| time_space_complexity | 2 | 2 |
| dry_run | — | — |

### lca-bst__memorized

Expected: `memorized` · Follow-ups asked: 1

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 0 | 0 |
| edge_cases | 0 | 0 |
| why_this_approach | 2 | 2 |
| code_explanation | 2 | 2 |
| pattern_recognition | 2 | 2 |
| time_space_complexity | 2 | 2 |
| dry_run | — | — |

### lca-bst__short

Expected: `understood` · Follow-ups asked: 1

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 2 | 2 |
| edge_cases | 2 | 2 |
| why_this_approach | 2 | 2 |
| code_explanation | 2 | 2 |
| pattern_recognition | 2 | 2 |
| time_space_complexity | 2 | 2 |
| dry_run | — | — |

### kth-largest__strong

Expected: `understood` · Follow-ups asked: 0

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 2 | 2 |
| edge_cases | 2 | 2 |
| why_this_approach | 2 | 2 |
| code_explanation | 2 | 2 |
| pattern_recognition | 2 | 2 |
| time_space_complexity | 2 | 2 |
| dry_run | — | — |

### kth-largest__memorized

Expected: `memorized` · Follow-ups asked: 1

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 0 | 0 |
| edge_cases | 2 | 2 |
| why_this_approach | 2 | 2 |
| code_explanation | 2 | 2 |
| pattern_recognition | 2 | 2 |
| time_space_complexity | 1 | 1 |
| dry_run | — | — |

### kth-largest__short

Expected: `understood` · Follow-ups asked: 1

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 2 | 2 |
| edge_cases | 2 | 2 |
| why_this_approach | 2 | 2 |
| code_explanation | 2 | 2 |
| pattern_recognition | 2 | — |
| time_space_complexity | 2 | — |
| dry_run | — | — |

### subsets__strong

Expected: `understood` · Follow-ups asked: 0

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 2 | 2 |
| edge_cases | 2 | 2 |
| why_this_approach | 2 | 2 |
| code_explanation | 2 | 2 |
| pattern_recognition | 2 | 2 |
| time_space_complexity | 2 | 2 |
| dry_run | 2 | — |

### subsets__memorized

Expected: `memorized` · Follow-ups asked: 0

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 0 | 0 |
| edge_cases | 2 | 1 |
| why_this_approach | 2 | 1 |
| code_explanation | 2 | 2 |
| pattern_recognition | — | 1 |
| time_space_complexity | 1 | 1 |
| dry_run | 2 | 2 |

### subsets__short

Expected: `understood` · Follow-ups asked: 0

| Dimension | Old | New |
|---|---:|---:|
| constraint_twist | 2 | 2 |
| edge_cases | 2 | 2 |
| why_this_approach | 2 | 2 |
| code_explanation | 2 | 2 |
| pattern_recognition | 2 | — |
| time_space_complexity | 2 | 2 |
| dry_run | 2 | 2 |

