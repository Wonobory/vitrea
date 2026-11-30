<script lang="ts">
	import { fold } from "$lib/transitions";
	import { Switch } from "$lib/components/ui/switch";
	import { Label } from "$lib/components/ui/label";
	import Segmented from "$lib/components/vitrea/Segmented.svelte";

	let soon = $state(false);
	let within = $state<"1" | "3" | "7">("1");
</script>

<div class="mx-auto w-full max-w-xs space-y-2.5 rounded-xl border bg-card p-4">
	<div class="flex items-center justify-between gap-4">
		<Label for="soon" class="flex flex-col items-start gap-0.5">
			<span>Closing soon</span>
			<span class="text-xs font-normal text-muted-foreground">Only auctions about to end</span>
		</Label>
		<Switch id="soon" bind:checked={soon} />
	</div>
	{#if soon}
		<div transition:fold>
			<Segmented
				options={[
					["1", "24 h"],
					["3", "3 days"],
					["7", "7 days"],
				]}
				value={within}
				onSelect={(v) => (within = v)}
				label="Closes within"
				role="radio"
				compact
				glass
			/>
		</div>
	{/if}
</div>
