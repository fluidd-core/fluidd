<template>
  <svg
    ref="filStatusSvg"
    viewBox="140 0 285 441"
    preserveAspectRatio="xMidYMid meet"
    class="svg-colors"
    :style="{ '--tip-duration': `${tipDuration}s` }"
  >
    <defs>
      <g
        id="sync-feedback"
        style="
          stroke: var(--color-outline);
          stroke-linecap: round;
          stroke-linejoin: round;
          fill: none;
        "
      >
        <path
          d="m18 9-4.22-5.61a1 1 0 0 0-1.56 0L8 9"
          style="stroke-width: 1; stroke-opacity: 0.8"
        />
        <path
          d="M13 8.24 18 15H8Z"
          style="stroke-width: 2"
        />
      </g>

      <g
        id="sync-feedback-buffer-piston"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
        style="stroke: var(--color-outline); fill: var(--color-outline)"
      >
        <rect
          x="3"
          y="0"
          width="30"
          height="40"
          rx="3"
          ry="3"
          fill="none"
          stroke-width="1.5"
        />
        <path
          d="m-15-4 9 4-9 4Z"
          stroke-width="1"
          fill-opacity="0.6"
        />
        <path
          d="M8 40h20"
          stroke-width="4"
        />
      </g>

      <g
        id="sync-feedback-buffer-box"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
        style="stroke: var(--color-outline)"
      >
        <rect
          x="0"
          y="0"
          width="36"
          height="45"
          rx="3"
          ry="3"
          class="fil-background"
          stroke-width="2"
          fill-opacity="0.6"
        />
        <path
          d="M-3 10h3m-3 12H.5M-3 34.5h3"
          stroke-width="2"
          stroke-opacity="0.6"
        />
        <path
          d="M8 0h20"
          stroke-width="4"
        />
      </g>

      <g
        id="sissors"
        style="
          stroke: var(--color-outline);
          fill: none;
          stroke-linecap: round;
          stroke-linejoin: round;
        "
      >
        <path
          d="M8.8 7.72c-.6 1.21-2.34 1.64-3.89 1S2.6 6.48 3.2 5.28s2.34-1.64 3.89-1S9.4 6.52 8.8 7.72m-3.89 1L21 16M7.09 19.68c-1.55.68-3.29.25-3.89-1s.17-2.73 1.71-3.4 3.29-.25 3.89 1-.17 2.72-1.71 3.4M21 8 4.91 15.32"
          style="fill: none; stroke-linecap: round; stroke-linejoin: round; stroke-width: 2"
        />
        <line
          x1="31"
          y1="12.5"
          x2="44"
          y2="12.5"
          style="stroke-width: 1; stroke-dasharray: 2, 2"
        />
      </g>

      <g id="sync-extruder">
        <g
          style="
            stroke: none;
            stroke-width: 2;
            stroke-dasharray: none;
            stroke-linecap: round;
            stroke-linejoin: round;
            stroke-miterlimit: 4;
          "
        >
          <rect
            style="fill: rgb(131, 148, 150)"
            x="145"
            y="506"
            width="710"
            height="256"
          />
          <rect
            style="fill: rgb(147, 161, 161)"
            x="324"
            y="506"
            width="355"
            height="256"
          />
          <rect
            style="fill: rgb(101, 123, 131)"
            x="274"
            y="364"
            width="455"
            height="142"
          />
          <rect
            style="fill: rgb(88, 110, 117)"
            x="181"
            y="222"
            rx="28"
            ry="28"
            width="639"
            height="142"
          />
          <rect
            style="fill: rgb(88, 110, 117)"
            x="181"
            y="108"
            width="639"
            height="142"
          />
          <path
            style="fill: rgb(88, 110, 117)"
            d="M322 762h355L559 904H441z"
          />
        </g>
        <g transform="matrix(23.2058 0 0 23.2058 329.7195 325.9517)">
          <path
            style="
              stroke: rgb(0, 0, 0);
              stroke-width: 0;
              stroke-dasharray: none;
              stroke-linecap: butt;
              stroke-dashoffset: 0;
              stroke-linejoin: miter;
              stroke-miterlimit: 4;
              is-custom-font: none;
              font-file-url: none;
              fill: rgb(254, 162, 54);
              fill-rule: nonzero;
              opacity: 1;
            "
            vector-effect="non-scaling-stroke"
            transform=" translate(-15.4288, -16.4198)"
            stroke-linecap="round"
            d="M25.032 26.16c2.884-2.883 4.184-6.74 3.928-10.51-1.511.013-3.021.021-4.531.034a9.01 9.01 0 0 1-2.594 7.277c-3.535 3.533-9.263 3.533-12.796 0a9.045 9.045 0 0 1 0-12.794c3.015-3.016 7.625-3.446 11.109-1.314-1.181 1.167-2.57 2.549-2.57 2.549-1 1.062.016 1.766.69 1.77h8.828a.613.613 0 0 0 .612-.612V3.804c.041-.825-.865-1.591-1.756-.7l-2.533 2.509C18.112 1.736 10.634 2.175 5.841 6.967c-5.3 5.3-5.3 13.892 0 19.193 5.3 5.299 13.892 5.299 19.191 0"
          />
        </g>
      </g>
      <g
        id="blob"
        style="stroke-linecap: round; stroke-linejoin: round"
      >
        <polygon
          points="0,0 -1,1 1,1 0,0"
          stroke-width="4"
          vector-effect="non-scaling-stroke"
        />
        <polygon
          points="-0.1,0.3 -0.5,0.7 0.3,0.7 -0.1,0.3"
          stroke-width="1"
          stroke="white"
          fill="white"
          opacity="0.3"
          vector-effect="non-scaling-stroke"
        />
      </g>
      <g
        id="filament-grip"
        style="stroke-linecap: round; stroke-linejoin: round"
      >
        <path
          fill="rgb(131,148,150)"
          d="M368 368v8c0 4.41-3.59 8-8 8h-16v-24h16c4.41 0 8 3.59 8 8m0 40v8c0 4.41-3.59 8-8 8h-48c-4.41 0-8-3.59-8-8v-8c0-4.41 3.59-8 8-8h48c4.41 0 8 3.59 8 8m-119.03 53.66-6.63-6.63c-4.53-4.53-10.56-7.03-16.96-7.03H160v-80h33.38c6.41 0 12.44-2.5 16.97-7.03l38.62-38.62a8 8 0 0 1 5.66-2.35H320c4.42 0 8 3.59 8 8v56h-16c-4.41 0-8-3.58-8-8v-25.39c0-4.42-3.57-8-8-8s-8 3.58-8 8v6.59L262.56 389c-1.52 1.91-3.81 3-6.25 3h-39.26c-4.42 0-8 3.58-8 8s3.58 8 8 8h39.26c7.33 0 14.16-3.28 18.75-9l13.68-17.1c.97 3.84 2.88 7.31 5.46 10.16-3.81 4.25-6.2 9.8-6.2 15.94v8c0 11.06 7.56 20.31 17.76 23.08-1.11 2.76-1.76 5.77-1.76 8.93v8c0 2.81.58 5.48 1.48 8h-50.85a8 8 0 0 1-5.66-2.34ZM368 456c0 4.41-3.59 8-8 8h-32c-4.41 0-8-3.59-8-8v-8c0-4.41 3.59-8 8-8h32c4.41 0 8 3.59 8 8zm0-128v8c0 4.41-3.59 8-8 8h-16v-16c0-2.82-.58-5.49-1.47-8H360c4.41 0 8 3.59 8 8"
        />
        <path
          :fill="currentGateColor"
          d="M300 250h50v60h-50Zm0 225h50v45h-50Z"
        />
      </g>
    </defs>

    <text
      x="282"
      y="18"
      font-size="16px"
      text-anchor="middle"
    >
      {{ statusText }}
    </text>
    <rect
      x="150"
      y="30"
      width="265"
      height="130"
      class="zone-background"
      rx="10"
      ry="10"
    />
    <rect
      x="150"
      y="333"
      width="265"
      height="66"
      class="zone-background"
      rx="10"
      ry="10"
    />
    <text
      v-if="bowdenLengthText"
      :x="BOWDEN_TEXT_X"
      y="176"
      font-size="11px"
      text-anchor="end"
    >
      {{ bowdenLengthText }}
    </text>
    <text
      v-if="bowdenLengthText && bowdenTravelledText"
      :x="BOWDEN_TEXT_X"
      y="189"
      font-size="11px"
      text-anchor="end"
    >
      {{ bowdenTravelledText }}
    </text>
    <g
      style="
        stroke: var(--color-outline);
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-width: 1;
      "
    >
      <path
        d="M242 25v380l7 6h2l7-6V25"
        style="fill: none; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1"
      />
    </g>

    <rect
      ref="filamentRect"
      x="243"
      y="25"
      width="14"
      :height="filamentRectHeight"
      :fill="currentGateColor"
      class="filament-animation"
      :class="tipFormingClass"
    />
    <transition name="fragment">
      <polygon
        v-if="upperNozzleFull"
        :points="upperNozzlePoints"
        :fill="upperNozzleColor"
      />
    </transition>
    <transition name="nozzle">
      <polygon
        v-if="lowerNozzleFull"
        class="nozzle-tip"
        points="257,396 243,396 243,405 249,412 249,413 251,413 251,412 257,405"
        :fill="lowerNozzleColor"
      />
    </transition>

    <g
      style="
        stroke: var(--color-outline);
        stroke-linejoin: round;
        stroke-width: 0;
        font-family: Roboto;
        font-size: 16;
      "
    >
      <template v-if="!isBypass">
        <g v-if="hasSensor(SENSOR_ENTRY)">
          <circle
            v-if="isHomingTo('entry')"
            cx="258"
            :cy="placeY('entry')"
            r="12"
            class="sensor-homing"
          />
          <circle
            cx="258"
            :cy="placeY('entry')"
            r="8"
            style="stroke-width: 1"
            :class="sensorClass(SENSOR_ENTRY)"
          />
          <text
            x="278"
            :y="placeY('entry') + 5"
            :class="{ 'text-disabled': !isSensorEnabled(SENSOR_ENTRY) }"
          >
            {{ entrySensorName }}
          </text>
        </g>

        <g v-if="hasSensor(SENSOR_EXIT)">
          <circle
            v-if="isHomingTo('exit')"
            cx="258"
            :cy="placeY('exit')"
            r="12"
            class="sensor-homing"
          />
          <circle
            cx="258"
            :cy="placeY('exit')"
            r="8"
            style="stroke-width: 1"
            :class="sensorClass(SENSOR_EXIT)"
          />
          <text
            x="278"
            :y="placeY('exit') + 5"
            :class="{ 'text-disabled': !isSensorEnabled(SENSOR_EXIT) }"
          >
            {{ exitSensorName }}
          </text>
          <transition name="homed">
            <text
              v-if="homedToGear"
              x="219.5"
              :y="placeY('exit') + 5"
              font-weight="bold"
            >
              H
            </text>
          </transition>
        </g>

        <g v-if="hasSensor(SENSOR_SHARED_EXIT) && !sharedExitIsExtruder">
          <circle
            v-if="isHomingTo('sharedExit')"
            cx="258"
            :cy="placeY('sharedExit')"
            r="12"
            class="sensor-homing"
          />
          <circle
            cx="258"
            :cy="placeY('sharedExit')"
            r="8"
            style="stroke-width: 1"
            :class="sensorClass(SENSOR_SHARED_EXIT)"
          />
          <text
            x="278"
            :y="placeY('sharedExit') + 5"
            :class="{ 'text-disabled': !isSensorEnabled(SENSOR_SHARED_EXIT) }"
          >
            {{ gateSensorName }}
          </text>
          <transition name="homed">
            <text
              v-if="homedToGate"
              x="219.5"
              :y="placeY('sharedExit') + 5"
              font-weight="bold"
            >
              H
            </text>
          </transition>
        </g>
      </template>

      <g
        v-if="hasEncoder"
        :transform="`translate(0, ${placeY('encoder') - ENCODER_Y})`"
      >
        <circle
          v-if="isHomingTo('encoder')"
          cx="258"
          cy="140"
          r="12"
          class="sensor-homing"
        />
        <g
          :class="{ 'encoder-reset': canResetEncoder }"
          :role="canResetEncoder ? 'button' : undefined"
          :tabindex="canResetEncoder ? 0 : undefined"
          :aria-label="canResetEncoder ? $t('app.mmu.tooltip.reset_encoder').toString() : undefined"
          @click="resetEncoder"
          @keydown.enter.prevent="resetEncoder"
          @keydown.space.prevent="resetEncoder"
        >
          <title v-if="encoderTitle">{{ encoderTitle }}</title>
          <circle
            cx="258"
            cy="140"
            r="8"
            stroke-width="1"
            :class="encoderClass"
          />
          <path
            d="m257 135 4 5-4 5"
            stroke-width="2"
            fill="none"
          />
        </g>
        <text
          x="278"
          y="145"
          :class="{ 'text-disabled': !encoderEnabled }"
        >
          {{ $t('app.mmu.label.encoder') }}
        </text>
        <text
          x="345"
          y="145"
          :class="{ 'text-disabled': !encoderEnabled }"
          font-size="11px"
        >
          {{ encoderPosText }}
        </text>
        <transition name="homed">
          <text
            v-if="homedToEncoder"
            x="219.5"
            y="145"
            font-weight="bold"
          >
            H
          </text>
        </transition>
      </g>

      <g v-if="hasSensor('extruder')">
        <circle
          v-if="isHomingTo('extruder')"
          cx="258"
          :cy="placeY('extruder')"
          r="12"
          class="sensor-homing"
        />
        <circle
          cx="258"
          :cy="placeY('extruder')"
          r="8"
          style="stroke-width: 1"
          :class="sensorClass('extruder')"
        />
        <text
          x="278"
          :y="placeY('extruder') + 5"
          :class="{ 'text-disabled': !isSensorEnabled('extruder') }"
        >
          {{ $t('app.mmu.label.extruder') }}
        </text>
        <transition name="homed">
          <text
            v-if="homedToExtruder"
            x="219.5"
            :y="placeY('extruder') + 5"
            font-weight="bold"
          >
            H
          </text>
        </transition>
      </g>

      <transition name="homed">
        <text
          v-if="homedToExtruderEntrance"
          x="219.5"
          :y="placeY('extruderEntrance') + 6"
          font-weight="bold"
        >
          H
        </text>
      </transition>

      <g v-if="hasSensor('toolhead')">
        <circle
          v-if="isHomingTo('toolhead')"
          cx="258"
          :cy="placeY('toolhead')"
          r="12"
          class="sensor-homing"
        />
        <circle
          cx="258"
          :cy="placeY('toolhead')"
          r="8"
          style="stroke-width: 1"
          :class="sensorClass('toolhead')"
        />
        <text
          x="278"
          :y="placeY('toolhead') + 5"
          :class="{ 'text-disabled': !isSensorEnabled('toolhead') }"
        >
          {{ $t('app.mmu.label.toolhead') }}
        </text>
        <transition name="homed">
          <text
            v-if="homedToToolhead"
            x="219.5"
            :y="placeY('toolhead') + 5"
            font-weight="bold"
          >
            H
          </text>
        </transition>
      </g>

      <text
        x="228"
        y="412"
        font-size="11px"
        font-weight="bold"
        text-anchor="end"
        :class="temperatureClass"
      >
        {{ temperatureText }}
      </text>

      <g
        v-if="hasSyncFeedback"
        :class="{ 'buffer-disabled': syncFeedbackState === 'disabled' }"
        :transform="`translate(0, ${syncFeedbackYPosition - BUFFER_Y})`"
      >
        <title v-if="bufferTitle">{{ bufferTitle }}</title>
        <g
          :style="{
            transform: `translate(232px, ${syncFeedbackPistonPos}px)`,
            transition: 'transform 250ms ease'
          }"
        >
          <use xlink:href="#sync-feedback-buffer-piston" />
          <text
            v-if="hasFilamentProportionalSensor"
            x="-22"
            y="4"
            font-size="11px"
            text-anchor="end"
            class="buffer-value"
          >
            {{ syncFeedbackPistonText }}
          </text>
        </g>
        <use
          xlink:href="#sync-feedback-buffer-box"
          transform="translate(232, 212)"
        />
        <transition name="fade">
          <use
            v-if="bufferArrows === 'neutral'"
            key="neutral"
            xlink:href="#sync-feedback"
            transform="translate(296, 247.5) scale(1.0,-1.0) rotate(90)"
          />
          <g
            v-else-if="bufferArrows === 'tension'"
            key="tension"
          >
            <use
              xlink:href="#sync-feedback"
              transform="translate(272, 199) scale(1.2)"
            />
            <use
              xlink:href="#sync-feedback"
              transform="translate(272, 271) scale(1.2,-1.2)"
            />
          </g>
          <g
            v-else-if="bufferArrows === 'compression'"
            key="compression"
          >
            <use
              xlink:href="#sync-feedback"
              transform="translate(272, 235) scale(1.2)"
            />
            <use
              xlink:href="#sync-feedback"
              transform="translate(272, 235) scale(1.2,-1.2)"
            />
          </g>
        </transition>
        <transition name="fade">
          <text
            v-if="bufferLabel"
            :key="bufferLabel"
            x="298"
            y="240"
            :opacity="bufferLabel === 'inactive' ? 0.6 : 1"
          >
            {{ bufferLabelText }}
          </text>
        </transition>
        <transition name="fade">
          <text
            v-if="bufferSensorText"
            :key="bufferSensorText"
            x="303"
            :y="bufferArrows === 'tension' ? 217 : 256"
            font-size="11px"
            class="buffer-value"
          >
            {{ bufferSensorText }}
          </text>
        </transition>
      </g>
      <text
        x="160"
        y="60"
        :class="tool === -2 ? 'tool-bypass' : 'tool-text'"
      >
        {{ toolText(tool) }}
      </text>
    </g>

    <transition name="fade">
      <use
        v-if="syncDrive"
        ref="sync"
        xlink:href="#sync-extruder"
        transform="translate(278, 385) scale(.030)"
      />
    </transition>

    <transition name="fade">
      <use
        v-if="isGripped"
        ref="grip"
        xlink:href="#filament-grip"
        transform="scale(.1) translate(1900, 420)"
      />
    </transition>

    <use
      v-if="action === ACTION_CUTTING_FILAMENT"
      ref="cut"
      xlink:href="#sissors"
      class="cut1-effect"
    />
    <g
      v-if="action === ACTION_CUTTING_TIP"
      :transform="`translate(0 ${scissorsShift})`"
    >
      <use
        ref="cutTip"
        xlink:href="#sissors"
        class="cut2-effect"
      />
    </g>

    <use
      v-if="action === ACTION_PURGING"
      ref="poop"
      xlink:href="#blob"
      class="blob-effect"
      :stroke="lowerNozzleColor"
      :fill="lowerNozzleColor"
    />
  </svg>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import MmuMixin from '@/mixins/mmu'
import StateMixin from '@/mixins/state'
import decimalRound from '@/util/decimal-round'
import { gcodeCommandBuilder } from '@/util/gcode-helpers'
import { mmuBufferArrows, mmuBufferLabel, mmuBufferPiston } from '@/util/mmu'

type MmuTipSensor = 'entry' | 'exit' | 'sharedExit' | 'encoder' | 'extruder' | 'toolhead'

interface MmuTipPlaces extends Record<MmuTipSensor, number> {
  unknown: number
  afterGate: number
  endBowden: number
  extruderEntrance: number
  beforeToolhead: number
  cutPoint: number
  gateBlade: number
  coolingTube: number
  nozzle: number
  clearance: number
}

interface MmuTipStatus {
  filamentPos: number
  bypass: boolean
  gateEmpty: boolean
  bowdenProgress: number
  extruderProgress?: number
  encoderTravel?: number
  direction?: number
  idle?: boolean
  parkedPastEndstop?: boolean
  noBowden: boolean
  cutFragment?: boolean
  gateCut?: boolean
  gateHomingEndstop?: MmuTipSensor
  sensors: Partial<Record<MmuTipSensor, boolean | null>>
}

const POS_UNLOADED = 0
const POS_HOMED_GATE = 1
const POS_START_BOWDEN = 2
const POS_IN_BOWDEN = 3
const POS_END_BOWDEN = 4
const POS_HOMED_ENTRY = 5
const POS_HOMED_EXTRUDER = 6
const POS_EXTRUDER_ENTRY = 7
const POS_HOMED_TS = 8
const POS_IN_EXTRUDER = 9
const POS_LOADED = 10
const DIRECTION_LOAD = 1
const DIRECTION_UNLOAD = -1

// the encoder reports movement, not presence, so it never bounds the tip
const PRESENCE_SENSORS: MmuTipSensor[] = ['entry', 'exit', 'sharedExit', 'extruder', 'toolhead']
const GATE_SENSORS = new Set<MmuTipSensor>(['entry', 'exit', 'sharedExit'])

const SENSOR_NAMES: Record<string, MmuTipSensor> = {
  mmu_entry: 'entry',
  mmu_exit: 'exit',
  mmu_shared_exit: 'sharedExit',
  encoder: 'encoder',
  extruder: 'extruder',
  toolhead: 'toolhead'
}

const STATE_PLACES: Record<number, keyof MmuTipPlaces> = {
  [POS_HOMED_ENTRY]: 'extruder',
  [POS_HOMED_EXTRUDER]: 'extruderEntrance',
  [POS_EXTRUDER_ENTRY]: 'beforeToolhead',
  [POS_HOMED_TS]: 'toolhead',
  [POS_IN_EXTRUDER]: 'coolingTube',
  [POS_LOADED]: 'nozzle'
}

function mmuTipSensor(name: string): MmuTipSensor | undefined {
  return SENSOR_NAMES[name.replace(/^.*:/, '').replace(/_\d+$/, '')]
}

function mmuHomingSensors(homing: { endstops?: string[] } | null | undefined): MmuTipSensor[] {
  const sensors = (homing?.endstops ?? []).map(name => mmuTipSensor(name))

  return sensors.filter((sensor): sensor is MmuTipSensor => sensor !== undefined)
}

// without a bowden the extruder sensor, when fitted, stands in for the shared exit
function sharedExitIsExtruder(status: MmuTipStatus) {
  return status.noBowden && status.sensors.extruder !== undefined
}

function gateHomingEndstop(status: MmuTipStatus) {
  const endstop =
    sharedExitIsExtruder(status) && status.gateHomingEndstop === 'sharedExit'
      ? 'extruder'
      : status.gateHomingEndstop
  if (endstop === undefined || endstop === 'encoder') return endstop

  return status.sensors[endstop] === undefined ? undefined : endstop
}

function parkedTip(status: MmuTipStatus, places: MmuTipPlaces, endstop?: MmuTipSensor) {
  if (!endstop) return places.afterGate - places.clearance

  return places[endstop] + (status.parkedPastEndstop ? places.clearance : -places.clearance)
}

// the bowden is measured from where the gate homing leaves the filament
function bowdenStart(status: MmuTipStatus, places: MmuTipPlaces) {
  const endstop = gateHomingEndstop(status)
  if (!endstop) return places.afterGate

  return places[endstop] + (status.parkedPastEndstop ? places.clearance : 0)
}

function bowdenTip(status: MmuTipStatus, places: MmuTipPlaces) {
  const start = bowdenStart(status, places)

  if (status.bowdenProgress >= 0) {
    const progress = Math.min(status.bowdenProgress, 100) / 100

    return start + (places.endBowden - start) * progress
  }

  if (status.filamentPos === POS_START_BOWDEN) return start
  if (status.filamentPos === POS_END_BOWDEN) return places.endBowden

  // the progress is withdrawn once the bowden move ends, so the tip is where that move was heading
  if (!status.idle && status.direction === DIRECTION_LOAD) return places.endBowden
  if (!status.idle && status.direction === DIRECTION_UNLOAD) return start

  return (start + places.endBowden) / 2
}

// the tip follows an encoder that homes the gate until the bowden move is reported
function encoderTip(status: MmuTipStatus, places: MmuTipPlaces) {
  const travel = status.encoderTravel
  if (travel === undefined || status.direction !== DIRECTION_LOAD) return undefined
  if (status.filamentPos > POS_HOMED_GATE) return undefined

  const start = bowdenStart(status, places)

  return start + (places.endBowden - start) * Math.min(travel, 1)
}

// 0 is the extruder gears and 100 the nozzle, negative when not reported
function extruderTip(status: MmuTipStatus, places: MmuTipPlaces) {
  const progress = status.extruderProgress ?? -1
  // without a homing sensor the state stays at the end of the bowden while the extruder loads
  if (progress < 0 || status.filamentPos < POS_END_BOWDEN) return undefined
  if (
    progress === 0 &&
    status.direction === DIRECTION_UNLOAD &&
    status.sensors.extruder !== undefined
  ) {
    return places.extruder
  }

  return (
    places.extruderEntrance +
    ((places.nozzle - places.extruderEntrance) * Math.min(progress, 100)) / 100
  )
}

function boundsTip(status: MmuTipStatus, sensor: MmuTipSensor) {
  if (status.bypass) return !GATE_SENSORS.has(sensor)

  return !(sensor === 'sharedExit' && sharedExitIsExtruder(status))
}

// a sensor past the cut sees the fragment, not the filament
function seesFragment(status: MmuTipStatus, places: MmuTipPlaces, sensor: MmuTipSensor) {
  return !!status.cutFragment && places[sensor] > places.cutPoint
}

function clearBoundsTip(status: MmuTipStatus, sensor: MmuTipSensor) {
  if (sensor === 'entry') return status.filamentPos <= POS_UNLOADED
  if (GATE_SENSORS.has(sensor)) return status.filamentPos <= POS_HOMED_GATE

  return true
}

function stateTip(status: MmuTipStatus, places: MmuTipPlaces) {
  const pos = status.filamentPos
  const endstop = gateHomingEndstop(status)
  // a cut leaves the filament end at the blade, on top of the fragment
  const statePlace = status.cutFragment && pos === POS_IN_EXTRUDER ? 'cutPoint' : STATE_PLACES[pos]
  const progressTip = extruderTip(status, places)

  if (status.bypass) {
    if (pos < POS_HOMED_ENTRY) return 0
    if (progressTip !== undefined) return progressTip

    return statePlace ? places[statePlace] : places.unknown
  }

  if (pos < POS_UNLOADED) return places.unknown

  const travelTip = encoderTip(status, places)
  if (travelTip !== undefined) return travelTip

  if (pos === POS_UNLOADED) {
    if (status.gateEmpty) return 0

    return parkedTip(status, places, endstop)
  }

  if (pos === POS_HOMED_GATE) return endstop ? places[endstop] : places.afterGate

  if (progressTip !== undefined) return progressTip
  if ([POS_START_BOWDEN, POS_IN_BOWDEN, POS_END_BOWDEN].includes(pos)) {
    return bowdenTip(status, places)
  }

  return statePlace ? places[statePlace] : places.unknown
}

// a held tip stands in for the reported position, the sensors still bound it
function mmuFilamentTip(status: MmuTipStatus, places: MmuTipPlaces, heldTip?: number) {
  if (status.gateCut) return places.gateBlade

  const sensors = PRESENCE_SENSORS.filter(
    sensor => boundsTip(status, sensor) && !seesFragment(status, places, sensor)
  )

  let lower = 0
  for (const sensor of sensors) {
    if (status.sensors[sensor] === true) lower = Math.max(lower, places[sensor])
  }

  // an unload leaves the tip at the sensor it has just cleared
  const clearance = status.direction === DIRECTION_UNLOAD ? 0 : places.clearance
  let upper = status.cutFragment ? places.cutPoint : Infinity
  for (const sensor of sensors) {
    const clear = status.sensors[sensor] === false && clearBoundsTip(status, sensor)
    if (clear && places[sensor] > lower) upper = Math.min(upper, places[sensor] - clearance)
  }

  // a reported extruder progress is followed through a homing move
  const held = extruderTip(status, places) === undefined ? heldTip : undefined

  return Math.max(lower, Math.min(held ?? stateTip(status, places), upper))
}

// where the filament path starts, the places below are measured from it
const PATH_TOP = 25
// a blade before the extruder is drawn midway between the extruder and toolhead sensors
const CUT_POINT_BEFORE_EXTRUDER = 310
const ENCODER_Y = 140
const TIP_DURATION_MIN = 0.3
const TIP_DURATION_MAX = 0.6
const BOWDEN_TEXT_X = 409

const PLACES = {
  entry: 25,
  exit: 55,
  sharedExit: 85,
  encoder: 115,
  extruder: 295,
  toolhead: 325,
  unknown: 8,
  afterGate: 100,
  endBowden: 290,
  extruderEntrance: 308,
  beforeToolhead: 315,
  cutPoint: 355,
  gateBlade: 134,
  coolingTube: 338,
  nozzle: 371,
  clearance: 12
} as const satisfies MmuTipPlaces

const BUFFER_Y = 235
const PISTON_TENSION_END = 222
const PISTON_TRAVEL = 24

@Component({})
export default class MmuFilamentStatus extends Mixins(StateMixin, MmuMixin) {
  readonly ENCODER_Y = ENCODER_Y
  readonly BOWDEN_TEXT_X = BOWDEN_TEXT_X
  readonly BUFFER_Y = BUFFER_Y

  heldTip: number | null = null
  tipDuration = 0
  shownTip: number | null = null
  shownPos: number | null = null

  get tipFormingClass() {
    return this.action === this.ACTION_FORMING_TIP ? 'form-tip-effect' : ''
  }

  get tipStatus(): MmuTipStatus {
    const gateStatus = this.mmuState?.gate_status?.[this.gate] ?? this.GATE_EMPTY

    return {
      filamentPos: this.filamentPos,
      bypass: this.isBypass,
      gateEmpty: gateStatus === this.GATE_EMPTY,
      bowdenProgress: this.bowdenProgress,
      extruderProgress: this.extruderProgress,
      encoderTravel: this.encoderTravel,
      direction: this.filamentDirection,
      idle: this.action === this.ACTION_IDLE,
      parkedPastEndstop: this.parkedPastEndstop,
      noBowden: this.noBowden,
      cutFragment: this.upperNozzleFull,
      gateCut: this.action === this.ACTION_CUTTING_FILAMENT,
      gateHomingEndstop: mmuTipSensor(this.configGateHomingEndstop),
      sensors: {
        entry: this.sensorValue(this.SENSOR_ENTRY),
        exit: this.sensorValue(this.SENSOR_EXIT),
        sharedExit: this.sensorValue(this.SENSOR_SHARED_EXIT),
        extruder: this.sensorValue('extruder'),
        toolhead: this.sensorValue('toolhead')
      }
    }
  }

  // Happy Hare 4.x: a positive distance parks past the endstop; 3.x: a negative one
  get parkedPastEndstop(): boolean {
    const distance = Number(this.mmuSettings.gate_parking_distance ?? 0)

    return this.mmuUnitConfig ? distance > 0 : distance < 0
  }

  get tipPlaces(): MmuTipPlaces {
    const places = { ...PLACES, endBowden: this.endOfBowdenPos, cutPoint: this.cutPointPos }
    // a negative distance puts the encoder before the shared exit sensor
    if (Number(this.mmuSettings.gate_endstop_to_encoder ?? 0) >= 0) return places

    return { ...places, sharedExit: PLACES.encoder, encoder: PLACES.sharedExit }
  }

  // filament the encoder has counted since it homed the gate for a load, as a share of the bowden
  get encoderTravel(): number | undefined {
    const homed = this.configGateHomingEndstop === 'encoder' && this.sensorValue('encoder') === true
    if (!homed || this.action !== this.ACTION_LOADING || !this.bowdenLength) return undefined

    return this.encoderPos / this.bowdenLength
  }

  get extruderProgress(): number {
    const progress = this.mmuState?.extruder_progress

    return typeof progress === 'number' ? progress : -1
  }

  get cutterBeforeExtruder(): boolean {
    const macro = String(this.mmuSettings.form_tip_macro ?? '')
      .trim()
      .split(/\s+/)[0]
    const variables = macro
      ? this.$typedState.printer.printer[`gcode_macro ${macro}_VARS`]
      : undefined

    return String(variables?.cutter_before_extruder).toLowerCase() === 'true'
  }

  get scissorsShift(): number {
    return this.cutPointPos - PLACES.cutPoint
  }

  // the reported top of the cut fragment, or a fixed place when it is not reported
  get cutPointPos(): number {
    const position = Number(this.mmuState?.filament_cut_fragment_position ?? 0)
    const length = Number(this.mmuSettings.toolhead_extruder_to_nozzle ?? 0)
    if (!(position > 0) || !(length > 0)) {
      return this.cutterBeforeExtruder ? CUT_POINT_BEFORE_EXTRUDER : PLACES.cutPoint
    }

    const share = Math.min(Math.max(1 - position / length, 0), 1)

    return PLACES.extruderEntrance + (PLACES.nozzle - PLACES.extruderEntrance) * share
  }

  get upperNozzlePoints(): string {
    const top = PATH_TOP + this.cutPointPos

    return `257,${top} 243,${top} 243,396 257,396`
  }

  get filamentTip(): number {
    return mmuFilamentTip(this.tipStatus, this.tipPlaces)
  }

  // the tip stays put during a homing move, unless a sensor moves it
  get filamentRectHeight(): number {
    if (!this.isHoming || this.heldTip === null) return this.filamentTip

    return mmuFilamentTip(this.tipStatus, this.tipPlaces, this.heldTip)
  }

  get bowdenLengthText(): string {
    if (this.isBypass || this.noBowden || !this.bowdenLength) return ''

    return this.$t('app.mmu.label.bowden_length', {
      length: Math.round(this.bowdenLength)
    }).toString()
  }

  get bowdenTravelledText(): string {
    if (this.bowdenProgress < 0) return ''

    const unloading = this.filamentDirection === this.DIRECTION_UNLOAD
    const percent = unloading ? 100 - this.bowdenProgress : this.bowdenProgress

    return `${percent}%`
  }

  placeY(place: keyof MmuTipPlaces): number {
    return PATH_TOP + this.tipPlaces[place]
  }

  get isHoming(): boolean {
    return !!this.mmuState?.homing
  }

  get isBypass(): boolean {
    return this.gate === this.TOOL_GATE_BYPASS
  }

  get noBowden(): boolean {
    return !this.unitDetails(this.unit).requireBowdenMove
  }

  get sharedExitIsExtruder(): boolean {
    return this.noBowden && this.hasSensor('extruder')
  }

  get endOfBowdenPos(): number {
    if (typeof this.toolheadSensor === 'boolean' && !this.configExtruderForceHoming) {
      return PLACES.endBowden
    }

    if (
      this.configExtruderHomingEndstop === 'none' ||
      this.configExtruderHomingEndstop === 'collision' ||
      this.configExtruderHomingEndstop === 'encoder' ||
      this.configExtruderHomingEndstop === 'mmu_gear_touch' ||
      this.configExtruderHomingEndstop === 'filament_compression'
    ) {
      return PLACES.extruderEntrance
    }

    if (this.configExtruderHomingEndstop === 'extruder') return PLACES.extruder

    return PLACES.endBowden
  }

  get statusText(): string {
    let posStr: string = ''
    if (['complete', 'error', 'cancelled', 'started'].includes(this.printState)) {
      posStr = this.capitalize(this.printState)
    } else if (this.homingSensorText) {
      posStr = this.$t('app.mmu.label.homing_to', {
        sensor: this.homingSensorText
      }).toString()
    } else if (this.action === this.ACTION_IDLE) {
      if (this.printState === 'printing') {
        posStr = `Printing (${this.numToolchanges}`
        if (this.slicerToolMap?.total_toolchanges) {
          posStr += `/${this.slicerToolMap?.total_toolchanges}`
        }
        posStr += ' swaps)'
      } else {
        posStr =
          this.filament !== 'Unloaded'
            ? `Filament: ${this.filamentPosition} mm`
            : 'Filament: Unloaded'
      }
    } else if (this.action === this.ACTION_LOADING || this.action === this.ACTION_UNLOADING) {
      posStr = `${this.action}: ${this.filamentPosition} mm`
    } else {
      posStr = this.action ?? ''
    }
    return posStr
  }

  private capitalize(str: string): string {
    if (!str) return str
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase()
  }

  get homingSensors(): MmuTipSensor[] {
    return mmuHomingSensors(this.mmuState?.homing)
  }

  isHomingTo(sensor: MmuTipSensor): boolean {
    return this.homingSensors.includes(sensor)
  }

  get homingSensorText(): string | null {
    const sensor = this.homingSensors[0]
    if (sensor === undefined) return null

    const texts: Record<MmuTipSensor, string> = {
      entry: this.entrySensorName,
      exit: this.exitSensorName,
      sharedExit: this.gateSensorName,
      encoder: this.$t('app.mmu.label.encoder').toString(),
      extruder: this.$t('app.mmu.label.extruder').toString(),
      toolhead: this.$t('app.mmu.label.toolhead').toString()
    }

    return texts[sensor]
  }

  get toolheadSensor() {
    return this.sensors['toolhead']
  }

  get encoderPosText(): string {
    if (this.encoderPos < 10000) {
      return `${this.encoderPos} mm`
    }
    return `${this.encoderPos}`
  }

  get entrySensorName(): string {
    return this.hasV4SensorName(this.SENSOR_ENTRY)
      ? this.$t('app.mmu.label.entry').toString()
      : this.$t('app.mmu.label.pre_gate').toString()
  }

  get exitSensorName(): string {
    return this.hasV4SensorName(this.SENSOR_EXIT)
      ? this.$t('app.mmu.label.exit').toString()
      : this.$t('app.mmu.label.gear').toString()
  }

  get gateSensorName(): string {
    if (this.hasV4SensorName(this.SENSOR_SHARED_EXIT)) {
      return this.$t('app.mmu.label.shared_exit').toString()
    }
    if (this.unitDetails(this.unit).multiGear) {
      return this.$t('app.mmu.label.hub_gate').toString()
    }
    return this.$t('app.mmu.label.gate').toString()
  }

  get temperatureClass(): string {
    const canExtrude = this.$typedState.printer.printer.extruder?.can_extrude ?? false
    if (canExtrude === false) return 'text-disabled'
    return ''
  }

  get temperatureText(): string {
    const extTemp = this.$typedState.printer.printer.extruder?.temperature ?? null
    if (extTemp) return `${extTemp.toFixed(0)}°C`
    return ''
  }

  private hasV4SensorName(sensorName: string): boolean {
    return this.sensorKey(sensorName) === sensorName
  }

  private hasSensor(sensorName: string): boolean {
    return this.sensorKey(sensorName) !== undefined
  }

  private sensorValue(sensorName: string): boolean | null | undefined {
    const key = this.sensorKey(sensorName)

    return key === undefined ? undefined : this.sensors[key]
  }

  private isSensorEnabled(sensorName: string): boolean {
    return this.sensorValue(sensorName) != null
  }

  private isSensorTriggered(sensorName: string): boolean {
    return this.sensorValue(sensorName) === true
  }

  sensorClass(sensorName: string): string {
    let sClass = ''
    if (!this.isSensorEnabled(sensorName)) {
      sClass = sensorName === 'extruder' ? 'sensor-disabled-extruder' : 'sensor-disabled'
    } else {
      sClass = this.isSensorTriggered(sensorName)
        ? 'sensor-triggered'
        : sensorName === 'extruder'
          ? 'sensor-open-extruder'
          : 'sensor-open'
    }
    return sClass
  }

  get encoderClass(): string {
    const state = this.encoderEnabled ? 'sensor-open' : 'sensor-disabled'

    return this.sensorValue('encoder') === true ? `${state} encoder-triggered` : state
  }

  get canResetEncoder(): boolean {
    return (
      this.klippyReady &&
      this.enabled &&
      this.canSend &&
      this.mmuState?.selector !== undefined &&
      this.unit >= 0
    )
  }

  get encoderTitle(): string {
    const lines: string[] = []
    if (this.canResetEncoder) {
      lines.push(this.$t('app.mmu.tooltip.reset_encoder').toString())
    }

    const analog = this.mmuState?.encoder?.analog?.value
    if (typeof analog === 'number') {
      lines.push(this.$t('app.mmu.tooltip.encoder_analog', { value: analog.toFixed(2) }).toString())
    }

    return lines.join('\n')
  }

  resetEncoder() {
    if (!this.canResetEncoder) return

    const perGate = (this.machineUnit?.encoders?.length ?? 0) > 1
    this.sendGcode(
      gcodeCommandBuilder('MMU_ENCODER', {
        UNIT: this.unit,
        GATE: perGate && this.gate >= 0 ? this.gate : undefined,
        POS: 0
      })
    )
  }

  get machineUnit() {
    const mmuMachine = this.$typedState.printer.printer.mmu_machine

    return mmuMachine?.[`unit_${this.unit}` as Klipper.MmuUnitKey]
  }

  get syncFeedbackYPosition(): number {
    return 250
  }

  get bufferArrows(): string {
    return mmuBufferArrows(
      this.sensorValue('filament_tension'),
      this.sensorValue('filament_compression'),
      this.syncFeedbackState
    )
  }

  get bufferLabel(): string {
    return mmuBufferLabel(
      this.syncFeedbackState,
      this.sensorValue('filament_tension'),
      this.sensorValue('filament_compression')
    )
  }

  get bufferLabelText(): string {
    const keys: Record<string, string> = {
      tension: 'label.tension',
      compression: 'label.compression',
      neutral: 'label.neutral',
      inactive: 'label.inactive',
      disabled: 'label.disabled'
    }

    return this.$t(`app.mmu.${keys[this.bufferLabel]}`).toString()
  }

  // name the triggered switch while the buffer is inactive
  get bufferSensorText(): string {
    if (this.bufferLabel !== 'inactive') return ''
    if (this.bufferArrows === 'tension') return this.$t('app.mmu.label.tension').toString()
    if (this.bufferArrows === 'compression') return this.$t('app.mmu.label.compression').toString()

    return ''
  }

  get bufferSettings(): Record<string, unknown> {
    const settings = this.$typedState.printer.printer.configfile.settings

    return settings[`mmu_buffer ${this.mmuBufferName ?? ''}`.toLowerCase()] ?? {}
  }

  get syncFeedbackPistonPos(): number {
    const number = (value: unknown) => (typeof value === 'number' ? value : undefined)

    const fraction = mmuBufferPiston({
      modelled: this.syncFeedbackBiasModelled,
      tension: this.sensorValue('filament_tension'),
      compression: this.sensorValue('filament_compression'),
      range: number(this.bufferSettings.buffer_range),
      maxRange: number(this.bufferSettings.buffer_maxrange),
      springState: String(this.bufferSettings.buffer_spring_state ?? '')
    })

    return PISTON_TENSION_END + fraction * PISTON_TRAVEL
  }

  get syncFeedbackPistonText(): string {
    return (
      decimalRound(this.mmuState?.sync_feedback_bias_raw ?? this.syncFeedbackBiasModelled, 2) || 0
    ).toFixed(2)
  }

  get bufferTitle(): string {
    const model = this.mmuState?.sync_feedback_bias_modelled
    if (!this.hasFilamentProportionalSensor || typeof model !== 'number') return ''

    return this.$t('app.mmu.tooltip.buffer_model', { value: model.toFixed(2) }).toString()
  }

  // homed from the encoder seeing the filament until the bowden move is reported
  get homedToEncoder(): boolean {
    if (this.configGateHomingEndstop !== 'encoder' || this.bowdenProgress >= 0) return false
    if (this.filamentPos === this.FILAMENT_POS_START_BOWDEN) return true

    const loading =
      this.filamentDirection === this.DIRECTION_LOAD &&
      this.filamentPos === this.FILAMENT_POS_UNLOADED

    return loading && this.sensorValue('encoder') === true
  }

  get homedToGear(): boolean {
    return (
      this.configGateHomingEndstop === this.SENSOR_EXIT &&
      this.filamentPos === this.FILAMENT_POS_HOMED_GATE
    )
  }

  get homedToGate(): boolean {
    return (
      this.configGateHomingEndstop === this.SENSOR_SHARED_EXIT &&
      this.filamentPos === this.FILAMENT_POS_HOMED_GATE
    )
  }

  get homedToExtruder(): boolean {
    return this.filamentPos === this.FILAMENT_POS_HOMED_ENTRY
  }

  get homedToExtruderEntrance(): boolean {
    return this.filamentPos === this.FILAMENT_POS_HOMED_EXTRUDER
  }

  // the state outlasts the homing so the marker ends once the tip moves on
  get homedToToolhead(): boolean {
    if (this.filamentTip > this.tipPlaces.toolhead) return false

    return this.filamentPos === this.FILAMENT_POS_HOMED_TS
  }

  // the fragment shows from the start of the cut, before its length is reported
  get upperNozzleFull(): boolean {
    return this.action === this.ACTION_CUTTING_TIP || this.varsFilamentRemaining > 0
  }

  get lowerNozzleFull(): boolean {
    return (
      this.filamentPos === this.FILAMENT_POS_LOADED ||
      !!this.varsFilamentRemaining ||
      !!this.varsFilamentRemainingColor
    )
  }

  get upperNozzleColor(): string {
    return this.varsFilamentRemainingColor || this.currentGateColor
  }

  get lowerNozzleColor(): string {
    if (this.varsFilamentRemainingColor) return this.varsFilamentRemainingColor
    return this.currentGateColor
  }

  get currentGateColor(): string {
    return this.gateDetails(this.gate).color
  }

  get isGripped(): boolean {
    return this.grip === 'Gripped' || this.servo === 'Down'
  }

  @Watch('filamentTip', { immediate: true })
  onFilamentTipChanged(tip: number) {
    if (!this.isHoming || this.heldTip === null) this.heldTip = tip
  }

  @Watch('isHoming')
  onHomingChanged(homing: boolean) {
    if (!homing) this.heldTip = this.filamentTip
  }

  // the first tip is drawn at once and a longer move takes longer
  @Watch('filamentRectHeight', { immediate: true })
  onFilamentRectHeightChanged(tip: number) {
    // a loaded tip is drawn back at once so it never overlaps a new cut fragment
    const covered = this.upperNozzleFull && this.shownTip === PLACES.nozzle
    const jump = this.shownTip === null || covered
    const moved = jump ? 0 : Math.abs(tip - (this.shownTip ?? 0))
    // a move within one state past the gate is timed by its length, any other takes the longest
    const scaled =
      this.shownPos === this.filamentPos && this.filamentPos > this.FILAMENT_POS_HOMED_GATE
    const share = scaled ? moved / PLACES.nozzle : 1

    this.tipDuration = moved ? TIP_DURATION_MIN + (TIP_DURATION_MAX - TIP_DURATION_MIN) * share : 0
    this.shownTip = tip
    this.shownPos = this.filamentPos
  }
}
</script>

<style scoped>
.svg-colors {
  --background: #ffffff;
  --zone-background: #f0f0f0;
  --color-outline: #2ca9bc;
}

.theme--dark .svg-colors {
  --background: #262629;
  --zone-background: #2c2c2c;
}

svg text {
  fill: currentColor;
}

svg text.buffer-value {
  fill: var(--color-outline);
}

.text-disabled {
  opacity: 0.5;
}

.buffer-disabled {
  opacity: 0.4;
}

.encoder-reset {
  cursor: pointer;
}

.sensor-homing {
  fill: none;
  stroke-width: 2;
  animation: sensor-homing 1s ease-in-out infinite;
}

@keyframes sensor-homing {
  0%,
  100% {
    opacity: 0.2;
  }
  50% {
    opacity: 1;
  }
}

.zone-background,
.sensor-open,
.sensor-disabled {
  fill: var(--zone-background);
}

.fil-background,
.sensor-open-extruder,
.sensor-disabled-extruder {
  fill: var(--background);
}

.sensor-triggered {
  fill: limegreen;
}

.sensor-disabled,
.sensor-disabled-extruder {
  stroke: #808080;
  stroke-dasharray: 2, 1;
}

.tool-text {
  font-size: 28px;
  font-weight: bold;
}

.tool-bypass {
  font-size: 16px;
  font-weight: normal;
}

@keyframes fadeInOut {
  0%,
  100% {
    opacity: 0;
    transform: translate(250px, 414px) scale(1);
  }
  90% {
    opacity: 1;
    transform: translate(250px, 414px) scale(16);
  }
}
.blob-effect {
  animation: fadeInOut 4s infinite;
}

@keyframes cut1 {
  0%,
  100% {
    opacity: 0.5;
    transform: translate(190px, 145px) scale(1.2);
  }
  30%,
  70% {
    opacity: 1;
    transform: translate(205px, 145px) scale(1.2);
  }
}
.cut1-effect {
  animation: cut1 3s infinite;
}

@keyframes cut2 {
  0%,
  100% {
    opacity: 0.5;
    transform: translate(190px, 365px) scale(1.2);
  }
  30%,
  70% {
    opacity: 1;
    transform: translate(205px, 365px) scale(1.2);
  }
}
.cut2-effect {
  animation: cut2 3s infinite;
}

@keyframes form-tip {
  0%,
  100% {
    height: 371px;
  }
  50% {
    height: 338px;
  }
}
.form-tip-effect {
  animation: form-tip 1s infinite;
}

.filament-animation {
  transition: height var(--tip-duration) ease-out;
}

.homed-leave-active {
  transition: opacity 0.6s ease-in;
}

.homed-leave-to {
  opacity: 0;
}

/* the nozzle changes once the filament tip has arrived */
.nozzle-tip {
  transition:
    opacity 0.05s linear var(--tip-duration),
    fill 0.15s linear var(--tip-duration);
}

.nozzle-enter,
.nozzle-leave-to {
  opacity: 0;
}

/* the arriving filament wipes the fragment away from the top, a frame ahead of the tip */
.fragment-leave-active {
  transform-box: fill-box;
  transform-origin: bottom;
  transition: transform var(--tip-duration) ease-out -0.02s;
}

.fragment-leave-to {
  transform: scaleY(0);
}

.encoder-triggered {
  stroke: limegreen;
  stroke-width: 2;
  stroke-dasharray: none;
}
</style>
