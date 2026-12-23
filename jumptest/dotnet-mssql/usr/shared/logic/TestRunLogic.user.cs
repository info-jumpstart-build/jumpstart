
using System;


namespace jumptest
{
   
    public interface ITestRunUserLogic : ITestRunLogic
    {
        // User-defined methods
    }

    public class TestRunUserLogic : TestRunLogic, ITestRunUserLogic
    {
        public TestRunUserLogic()
        {
           
        }
        
    }
}

