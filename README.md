# Accounts Dashboard (Angular 17)

Mock-data accounts dashboard. Standalone components, inline templates, signals, new control flow (`@if`, `@for`).

## Set up

```bash
npm install -g @angular/cli@17
ng new bank-dashboard --style=scss --routing=false --ssr=false
cd bank-dashboard

# generate the files (inline template, no spec files)
ng g c dashboard --inline-template --skip-tests
ng g c dashboard/account-list --inline-template --skip-tests
ng g c dashboard/balance-summary --inline-template --skip-tests
ng g c dashboard/transaction-table --inline-template --skip-tests
ng g s services/account --skip-tests
ng g p shared/mask --skip-tests
```

Then replace the contents of each generated file with the matching file in this zip
(and copy `models/account.model.ts`, `styles.scss` and `index.html`, plus each component's `.scss`).
Finally run `ng serve`.

## Angular 17 notes

- `input()` / `output()` arrive in later versions, so this uses `@Input` / `@Output`.
- Because inputs are not signals, `BalanceSummary` and `TransactionTable` copy inputs into
  private signals inside `@Input` setters, so `computed()` can react to them.
- Every component and the pipe declare `standalone: true` (the v17 CLI adds this for you).
- `toSignal` and `toObservable` are in developer preview in v17 but work fine.

## Structure

src/app/
  models/account.model.ts
  services/account.service.ts       Mock API (Observables with a delay)
  shared/mask.pipe.ts               0100482194 -> •••• 2194
  dashboard/
    dashboard.component.ts          Container: loads data, owns selection
    account-list/                   @Input / @Output
    balance-summary/                computed signals, SVG trend
    transaction-table/              search, filter, sort with signals

## Next steps

1. Replace the mock service with `HttpClient` + `json-server`.
2. Add routing: `/accounts/:id`.
3. Funds transfer reactive form, then a maker-checker approvals queue.
4. Login, guards, interceptor, role-based menus.
5. Tests for `rows` (table) and `trend` (summary).

All data is mock data. Never use real customer data for practice.
