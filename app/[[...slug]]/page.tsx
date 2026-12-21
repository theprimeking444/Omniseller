import StoreApp from '@/components/StoreApp';

export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  const initialPath = '/' + (slug || []).join('/');
  return <StoreApp initialPath={initialPath} />;
}
