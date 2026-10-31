import './FilterMenu.css'
import { useState } from 'react'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown'
import CheckIcon from '@mui/icons-material/Check'
import clsx from 'clsx'
import { useSearchParams } from 'react-router'

export type FilterOption = { value: string; label: string }

type Props = {
  param: string
  label: string
  options: FilterOption[]
  allLabel?: string
  testId: string
}

export function FilterMenu({ param, label, options, allLabel = 'All', testId }: Props) {
  const [params, setParams] = useSearchParams()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const current = options.find((option) => option.value === params.get(param))

  function choose(value: string | null) {
    const next = new URLSearchParams(params)
    if (value === null) next.delete(param)
    else next.set(param, value)
    next.delete('page')
    setParams(next, { replace: true })
    setAnchor(null)
  }

  return (
    <>
      <Button
        variant="outlined"
        className={clsx('filter-menu', current && 'set')}
        endIcon={<ArrowDropDownIcon />}
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-haspopup="menu"
        data-testid={testId}
      >
        {current ? `${label}: ${current.label}` : label}
      </Button>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
      >
        <MenuItem selected={!current} onClick={() => choose(null)} data-testid={`${testId}-all`}>
          <ListItemIcon>{!current && <CheckIcon fontSize="small" />}</ListItemIcon>
          <ListItemText>{allLabel}</ListItemText>
        </MenuItem>
        <Divider />
        {options.map((option) => (
          <MenuItem
            key={option.value}
            selected={current?.value === option.value}
            onClick={() => choose(option.value)}
            data-testid={`${testId}-option`}
          >
            <ListItemIcon>{current?.value === option.value && <CheckIcon fontSize="small" />}</ListItemIcon>
            <ListItemText>{option.label}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
