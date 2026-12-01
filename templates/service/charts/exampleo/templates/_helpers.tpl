{{- define "exampleo.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "exampleo.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $name := default .Chart.Name .Values.nameOverride }}
{{- if contains $name .Release.Name }}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}
{{- end }}

{{- define "exampleo.labels" -}}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
app.kubernetes.io/name: {{ include "exampleo.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{- /* Takes (dict "root" $ "component" "api"). */ -}}
{{- define "exampleo.selectorLabels" -}}
app.kubernetes.io/name: {{ include "exampleo.name" .root }}
app.kubernetes.io/instance: {{ .root.Release.Name }}
app.kubernetes.io/component: {{ .component }}
{{- end }}

{{- define "exampleo.image" -}}
{{- printf "%s:%s" .Values.image.repository (default .Chart.AppVersion .Values.image.tag) }}
{{- end }}

{{- define "exampleo.migrateImage" -}}
{{- printf "%s:%s" .Values.migrations.image.repository (default .Chart.AppVersion .Values.migrations.image.tag) }}
{{- end }}

{{- define "exampleo.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}
{{- default (include "exampleo.fullname" .) .Values.serviceAccount.name }}
{{- else }}
{{- default "default" .Values.serviceAccount.name }}
{{- end }}
{{- end }}

{{- define "exampleo.validate" -}}
{{- if not .Values.secrets.existingSecret }}
{{- fail "secrets.existingSecret is required: DATABASE_URL, REDIS_URL, TEREO_CLIENT_SECRET, REQUEST_HANDLER_KEY, ENCRYPTION_KEYS and CURSOR_KEYS" }}
{{- end }}
{{- if not .Values.tereoUrl }}
{{- fail "tereoUrl is required" }}
{{- end }}
{{- if not .Values.encryptionKeyId }}
{{- fail "encryptionKeyId is required: the id in ENCRYPTION_KEYS that seals new values" }}
{{- end }}
{{- if not .Values.cursorKeyId }}
{{- fail "cursorKeyId is required: the id in CURSOR_KEYS that signs new list cursors" }}
{{- end }}
{{- if eq (toString .Values.trustProxy) "true" }}
{{- fail "trustProxy \"true\" is refused by Exampleo: it would trust any client's X-Forwarded-For" }}
{{- end }}
{{- end }}

{{- /* Configuration shared by the pods and the migration Job. */ -}}
{{- define "exampleo.env" -}}
# The root filesystem is read-only; tools that write to $HOME get the scratch volume.
- name: HOME
  value: /tmp
- name: TEREO_URL
  value: {{ .Values.tereoUrl | quote }}
- name: TEREO_CLIENT_ID
  value: {{ .Values.tereoClientId | quote }}
- name: ENCRYPTION_KEY_ID
  value: {{ .Values.encryptionKeyId | quote }}
- name: CURSOR_KEY_ID
  value: {{ .Values.cursorKeyId | quote }}
- name: CORS_ORIGINS
  value: {{ join "," .Values.corsOrigins | quote }}
- name: TRUST_PROXY
  value: {{ .Values.trustProxy | toString | quote }}
- name: LOG_LEVEL
  value: {{ .Values.logLevel | quote }}
- name: SHUTDOWN_TIMEOUT_SECONDS
  value: {{ sub (int .Values.terminationGracePeriodSeconds) (add (int .Values.api.preStopSleepSeconds) 5) | quote }}
# @ui-start
{{- with .Values.ui.clientId }}
- name: UI_CLIENT_ID
  value: {{ . | quote }}
{{- end }}
{{- with .Values.ui.tereoUrl }}
- name: UI_TEREO_URL
  value: {{ . | quote }}
{{- end }}
# @ui-end
{{- with .Values.otelExporterEndpoint }}
- name: OTEL_EXPORTER_OTLP_ENDPOINT
  value: {{ . | quote }}
{{- end }}
{{- range $name, $value := .Values.env }}
- name: {{ $name }}
  value: {{ $value | toString | quote }}
{{- end }}
{{- end }}

{{- define "exampleo.envFrom" -}}
- secretRef:
    name: {{ .Values.secrets.existingSecret }}
{{- with .Values.extraEnvFrom }}
{{ toYaml . }}
{{- end }}
{{- end }}
