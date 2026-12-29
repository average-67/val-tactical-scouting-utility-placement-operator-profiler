import { ArrowRight } from 'lucide-react'
import { AgentIcon } from '@/components/shared/agent-icon'
import { GoPicture } from '@/components/shared/go'
import { useLinks } from '@/hooks/use-links'
import { capitalise } from '@/lib/text/format'

type HolderChainProps = { agents: string[]; map?: string }

export function HolderChain({ agents, map }: HolderChainProps) {
  const links = useLinks()
  return (
    <ol aria-label="Holder order" className="mt-3 flex flex-wrap items-center gap-1.5">
      {agents.map((a, i) => (
        <li key={a} className="flex items-center gap-1.5">
          {i > 0 && <ArrowRight aria-hidden className="size-3.5 text-faint" />}
          <span className={i === 0 ? 'rounded-sm bg-accent-tint p-0.5' : 'p-0.5'}>
            <GoPicture go={links.agent(a, map)} label={capitalise(a)}>
              <AgentIcon name={capitalise(a)} size={24} />
            </GoPicture>
          </span>
        </li>
      ))}
    </ol>
  )
}
