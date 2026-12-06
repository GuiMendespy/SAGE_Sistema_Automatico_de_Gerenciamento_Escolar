import HtmlTestRunner

from django.test.runner import DiscoverRunner


class HTMLTestRunner(DiscoverRunner):

    def get_resultclass(self):
        return None

    def run_suite(self, suite, **kwargs):
        runner = HtmlTestRunner.HTMLTestRunner(
            output="relatorios_testes",
            report_title="SAGE - Relatório de Testes",
            report_name="SAGE_Testes",
            combine_reports=True,
            add_timestamp=False,
            verbosity=2
        )

        return runner.run(suite)